-- =============================================
-- FUELFLOW DATABASE SCHEMA
-- Run this in Supabase SQL Editor
-- =============================================

-- 1. USERS TABLE (extends Supabase auth)
CREATE TABLE public.profiles (
  id UUID REFERENCES auth.users(id) PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(100) NOT NULL,
  role VARCHAR(20) NOT NULL DEFAULT 'operator',
  phone VARCHAR(15),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Policy: Users can read all profiles
CREATE POLICY "Profiles are viewable by authenticated users" ON public.profiles
  FOR SELECT USING (auth.role() = 'authenticated');

-- Policy: Users can update own profile
CREATE POLICY "Users can update own profile" ON public.profiles
  FOR UPDATE USING (auth.uid() = id);

-- 2. FUEL TYPES
CREATE TABLE public.fuel_types (
  id SERIAL PRIMARY KEY,
  code VARCHAR(10) UNIQUE NOT NULL,
  name VARCHAR(50) NOT NULL,
  price DECIMAL(10,2) NOT NULL,
  is_active BOOLEAN DEFAULT true
);

-- Insert default fuel types
INSERT INTO public.fuel_types (code, name, price) VALUES
('PET', 'Petrol', 103.50),
('DSL', 'Diesel', 91.50);

-- 3. TANKS
CREATE TABLE public.tanks (
  id SERIAL PRIMARY KEY,
  tank_number VARCHAR(20) UNIQUE NOT NULL,
  fuel_type_id INTEGER REFERENCES public.fuel_types(id),
  capacity DECIMAL(12,2) NOT NULL,
  current_stock DECIMAL(12,2) DEFAULT 0,
  is_active BOOLEAN DEFAULT true
);

-- Insert default tanks
INSERT INTO public.tanks (tank_number, fuel_type_id, capacity, current_stock) VALUES
('TANK-01', 1, 20000, 15000),
('TANK-02', 2, 20000, 18000);

-- 4. DIP READINGS (Daily stock entries)
CREATE TABLE public.dip_readings (
  id SERIAL PRIMARY KEY,
  tank_id INTEGER REFERENCES public.tanks(id),
  reading_date DATE NOT NULL,
  opening_dip DECIMAL(12,2),
  closing_dip DECIMAL(12,2),
  opening_totalizer DECIMAL(15,2),
  closing_totalizer DECIMAL(15,2),
  purchase_qty DECIMAL(12,2) DEFAULT 0,
  entered_by UUID REFERENCES public.profiles(id),
  status VARCHAR(20) DEFAULT 'draft',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(tank_id, reading_date)
);

-- 5. DAILY SALES (Auto-calculated)
CREATE TABLE public.daily_sales (
  id SERIAL PRIMARY KEY,
  tank_id INTEGER REFERENCES public.tanks(id),
  sale_date DATE NOT NULL,
  dip_sales DECIMAL(12,2),
  totalizer_sales DECIMAL(12,2),
  difference DECIMAL(12,4),
  loss_percent DECIMAL(5,2),
  unit_price DECIMAL(10,2),
  total_revenue DECIMAL(15,2),
  status VARCHAR(20) DEFAULT 'pending',
  approved_by UUID REFERENCES public.profiles(id),
  approved_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(tank_id, sale_date)
);

-- 6. TOKEN ORDERS (Customer purchases)
CREATE TABLE public.token_orders (
  id SERIAL PRIMARY KEY,
  order_number VARCHAR(20) UNIQUE NOT NULL,
  customer_name VARCHAR(100) NOT NULL,
  customer_phone VARCHAR(15) NOT NULL,
  vehicle_number VARCHAR(20),
  fuel_type_id INTEGER REFERENCES public.fuel_types(id),
  quantity_liters DECIMAL(10,2),
  amount DECIMAL(12,2) NOT NULL,
  payment_id VARCHAR(100),
  payment_status VARCHAR(20) DEFAULT 'pending',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 7. FUEL TOKENS (QR Tokens)
CREATE TABLE public.fuel_tokens (
  id SERIAL PRIMARY KEY,
  order_id INTEGER REFERENCES public.token_orders(id),
  token_code VARCHAR(50) UNIQUE NOT NULL,
  fuel_type_id INTEGER REFERENCES public.fuel_types(id),
  quantity DECIMAL(10,2),
  amount DECIMAL(12,2) NOT NULL,
  status VARCHAR(20) DEFAULT 'paid',
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
  used_at TIMESTAMP WITH TIME ZONE,
  used_by UUID REFERENCES public.profiles(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 8. SCAN LOGS (Audit trail)
CREATE TABLE public.scan_logs (
  id SERIAL PRIMARY KEY,
  token_id INTEGER REFERENCES public.fuel_tokens(id),
  scanned_by UUID REFERENCES public.profiles(id),
  scan_result VARCHAR(20) NOT NULL,
  scanned_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- =============================================
-- ENABLE ROW LEVEL SECURITY ON ALL TABLES
-- =============================================

ALTER TABLE public.fuel_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tanks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dip_readings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_sales ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.token_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fuel_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scan_logs ENABLE ROW LEVEL SECURITY;

-- Public read access for fuel_types and tanks
CREATE POLICY "Fuel types are viewable by everyone" ON public.fuel_types FOR SELECT USING (true);
CREATE POLICY "Tanks are viewable by everyone" ON public.tanks FOR SELECT USING (true);

-- Token orders and tokens - public can create, authenticated can read
CREATE POLICY "Anyone can create token orders" ON public.token_orders FOR INSERT WITH CHECK (true);
CREATE POLICY "Anyone can view their own orders" ON public.token_orders FOR SELECT USING (true);
CREATE POLICY "Anyone can create tokens" ON public.fuel_tokens FOR INSERT WITH CHECK (true);
CREATE POLICY "Anyone can view tokens" ON public.fuel_tokens FOR SELECT USING (true);
CREATE POLICY "Authenticated users can update tokens" ON public.fuel_tokens FOR UPDATE USING (auth.role() = 'authenticated');

-- Dip readings - authenticated users only
CREATE POLICY "Authenticated users can manage dip readings" ON public.dip_readings FOR ALL USING (auth.role() = 'authenticated');

-- Daily sales - authenticated users only
CREATE POLICY "Authenticated users can manage daily sales" ON public.daily_sales FOR ALL USING (auth.role() = 'authenticated');

-- Scan logs - authenticated users only
CREATE POLICY "Authenticated users can manage scan logs" ON public.scan_logs FOR ALL USING (auth.role() = 'authenticated');

-- Tanks update for authenticated users
CREATE POLICY "Authenticated users can update tanks" ON public.tanks FOR UPDATE USING (auth.role() = 'authenticated');

-- =============================================
-- HELPER FUNCTION: Generate Order Number
-- =============================================
CREATE OR REPLACE FUNCTION generate_order_number()
RETURNS TEXT AS $$
BEGIN
  RETURN 'ORD-' || TO_CHAR(NOW(), 'YYYYMMDD') || '-' || LPAD(FLOOR(RANDOM() * 10000)::TEXT, 4, '0');
END;
$$ LANGUAGE plpgsql;

-- =============================================
-- HELPER FUNCTION: Generate Token Code
-- =============================================
CREATE OR REPLACE FUNCTION generate_token_code()
RETURNS TEXT AS $$
BEGIN
  RETURN 'TKN-' || TO_CHAR(NOW(), 'YYYYMMDD') || '-' || LPAD(FLOOR(RANDOM() * 100000)::TEXT, 5, '0');
END;
$$ LANGUAGE plpgsql;

-- =============================================
-- CREATE TEST USERS (Run after setting up auth)
-- =============================================
-- Note: Create users via Supabase Auth UI first, then run:
-- 
-- INSERT INTO public.profiles (id, name, email, role) VALUES
-- ('user-uuid-from-auth', 'Admin User', 'admin@amu.ac.in', 'admin'),
-- ('user-uuid-from-auth', 'Supervisor', 'supervisor@amu.ac.in', 'supervisor'),
-- ('user-uuid-from-auth', 'Operator', 'operator@amu.ac.in', 'operator');

-- =============================================
-- SAMPLE DATA FOR DEMO
-- =============================================

-- Sample token orders for demo
INSERT INTO public.token_orders (order_number, customer_name, customer_phone, vehicle_number, fuel_type_id, quantity_liters, amount, payment_status) VALUES
('ORD-20240205-0001', 'Rahul Kumar', '9876543210', 'UP81AB1234', 1, 4.83, 500, 'success'),
('ORD-20240205-0002', 'Priya Singh', '9876543211', 'UP81CD5678', 2, 5.46, 500, 'success');

-- Sample tokens
INSERT INTO public.fuel_tokens (order_id, token_code, fuel_type_id, quantity, amount, status, expires_at) VALUES
(1, 'TKN-20240205-00001', 1, 4.83, 500, 'paid', NOW() + INTERVAL '1 hour'),
(2, 'TKN-20240205-00002', 2, 5.46, 500, 'used', NOW() - INTERVAL '1 hour');

-- Update second token as used
UPDATE public.fuel_tokens SET used_at = NOW() - INTERVAL '30 minutes' WHERE id = 2;
