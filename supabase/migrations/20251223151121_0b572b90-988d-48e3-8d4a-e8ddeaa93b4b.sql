-- Fix security: Restrict customers table to authenticated users only
DROP POLICY IF EXISTS "Allow all access to customers" ON public.customers;

CREATE POLICY "Authenticated users can view customers"
ON public.customers
FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Authenticated users can insert customers"
ON public.customers
FOR INSERT
TO authenticated
WITH CHECK (true);

CREATE POLICY "Authenticated users can update customers"
ON public.customers
FOR UPDATE
TO authenticated
USING (true);

CREATE POLICY "Authenticated users can delete customers"
ON public.customers
FOR DELETE
TO authenticated
USING (true);

-- Fix security: Restrict drivers table to authenticated users only
DROP POLICY IF EXISTS "Allow all access to drivers" ON public.drivers;

CREATE POLICY "Authenticated users can view drivers"
ON public.drivers
FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Authenticated users can insert drivers"
ON public.drivers
FOR INSERT
TO authenticated
WITH CHECK (true);

CREATE POLICY "Authenticated users can update drivers"
ON public.drivers
FOR UPDATE
TO authenticated
USING (true);

CREATE POLICY "Authenticated users can delete drivers"
ON public.drivers
FOR DELETE
TO authenticated
USING (true);