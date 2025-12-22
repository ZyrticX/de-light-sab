-- Add date range columns to purchases table for weekly tracking
ALTER TABLE public.purchases 
ADD COLUMN IF NOT EXISTS from_date date,
ADD COLUMN IF NOT EXISTS to_date date;

-- Add comment for clarity
COMMENT ON COLUMN public.purchases.from_date IS 'תאריך התחלה של תקופת הרכש';
COMMENT ON COLUMN public.purchases.to_date IS 'תאריך סיום של תקופת הרכש';