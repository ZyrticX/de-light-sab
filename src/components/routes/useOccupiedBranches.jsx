import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';

/**
 * Hook that returns a list of occupied branches (already assigned to active routes)
 * A branch is considered "occupied" if it's in a route that:
 * 1. Has status "מתוכנן" or "פעיל" (not "הושלם" or "בוטל")
 * 2. The stop itself has status "ממתין" or "בדרך" (not "נמסר", "תקלה", or "דילוג")
 * 
 * Returns: { occupiedBranches: Set<string>, isLoading: boolean }
 * The Set contains strings in format: "customer_name|branch_name"
 */
export function useOccupiedBranches() {
  const { data: routes = [], isLoading } = useQuery({
    queryKey: ['routes-for-occupied'],
    queryFn: () => base44.entities.Route.list(),
    staleTime: 30000, // 30 seconds
  });

  // Find all branches that are already occupied in active routes
  const occupiedBranches = new Set();
  
  routes.forEach(route => {
    // Only check routes that are planned or active (not completed or cancelled)
    if (route.status === 'הושלם' || route.status === 'בוטל') {
      return;
    }
    
    // Check each stop in the route
    (route.stops || []).forEach(stop => {
      // Only consider stops that are still pending or in progress
      // Exclude stops that are delivered, had issues, or were skipped
      if (stop.status === 'נמסר' || stop.status === 'תקלה' || stop.status === 'דילוג') {
        return;
      }
      
      // Create a unique key for this branch
      if (stop.customer_name && stop.branch_name) {
        const key = `${stop.customer_name}|${stop.branch_name}`;
        occupiedBranches.add(key);
      }
    });
  });

  return { occupiedBranches, isLoading };
}

/**
 * Check if a branch is occupied
 * @param {Set} occupiedBranches - Set from useOccupiedBranches
 * @param {string} customerName - Customer name
 * @param {string} branchName - Branch name
 * @returns {boolean}
 */
export function isBranchOccupied(occupiedBranches, customerName, branchName) {
  const key = `${customerName}|${branchName}`;
  return occupiedBranches.has(key);
}