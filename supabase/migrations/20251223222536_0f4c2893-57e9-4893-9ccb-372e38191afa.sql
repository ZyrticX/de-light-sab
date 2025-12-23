-- Add amount_paid column to track how much has been paid
ALTER TABLE purchases ADD COLUMN IF NOT EXISTS amount_paid NUMERIC DEFAULT 0;

-- Add payment_history column to store payment history as JSON array
ALTER TABLE purchases ADD COLUMN IF NOT EXISTS payment_history JSONB DEFAULT '[]'::jsonb;

-- Sync existing data - set amount_paid from payment_amount where payment was made
UPDATE purchases SET amount_paid = COALESCE(payment_amount, 0) WHERE payment_status = 'שולם' AND (amount_paid IS NULL OR amount_paid = 0);