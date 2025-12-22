import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';

/**
 * Hook that returns a list of occupied branches (already assigned to active routes)
 * A branch is considered "occupied" if it's in a route that:
 * 1. Has status "מתוכנן" or "פעיל" (not "הושלם" or "בוטל" or "אושר")
 * 2. The stop itself has status "ממתין" or "בדרך" (not "נמסר", "תקלה", or "דילוג")
 * 3. Optionally filtered by date
 * 
 * @param {string|null} filterDate - If provided, only consider routes on this date. If null, returns empty set (for historical mode)
 * Returns: { occupiedBranches: Set<string>, isLoading: boolean }
 * The Set contains strings in format: "ID:branch_id" OR "NAME:customer_name|branch_name"
 */
export function useOccupiedBranches(filterDate = null) {
  const { data: routes = [], isLoading } = useQuery({
    queryKey: ['routes-for-occupied'],
    queryFn: () => base44.entities.Route.list(),
    staleTime: 30000, // 30 seconds
  });

  // Find all branches that are already occupied in active routes
  const occupiedBranches = new Set();
  
  // If filterDate is null (historical mode), return empty set - no branches are occupied
  if (filterDate === null) {
    return { occupiedBranches, isLoading };
  }
  
  routes.forEach(route => {
    // Only check routes that are planned or active (not completed or cancelled or approved)
    if (route.status === 'הושלם' || route.status === 'בוטל' || route.status === 'אושר') {
      return;
    }
    
    // Only consider routes on the same date
    if (route.route_date !== filterDate) {
      return;
    }
    
    // Check each stop in the route
    (route.stops || []).forEach(stop => {
      // Only consider stops that are still pending or in progress
      // Exclude stops that are delivered, had issues, or were skipped
      if (stop.status === 'נמסר' || stop.status === 'תקלה' || stop.status === 'דילוג') {
        return;
      }
      
      // Prefer using ID if available (more robust)
      if (stop.branch_id) {
        occupiedBranches.add(`ID:${stop.branch_id}`);
      } 
      // Fallback to name-based key for older routes or if ID is missing
      else if (stop.customer_name && stop.branch_name) {
        const key = `NAME:${stop.customer_name}|${stop.branch_name}`;
        occupiedBranches.add(key);
      }
    });
  });

  return { occupiedBranches, isLoading };
}

/**
 * Check if a branch is occupied
 * @param {Set} occupiedBranches - Set from useOccupiedBranches
 * @param {string} branchId - Branch ID (e.g. "customerId_index")
 * @param {string} customerName - Customer name (fallback)
 * @param {string} branchName - Branch name (fallback)
 * @returns {boolean}
 */
export function isBranchOccupied(occupiedBranches, branchId, customerName, branchName) {
  if (branchId && occupiedBranches.has(`ID:${branchId}`)) {
    return true;
  }
  if (customerName && branchName && occupiedBranches.has(`NAME:${customerName}|${branchName}`)) {
    return true;
  }
  return false;
}