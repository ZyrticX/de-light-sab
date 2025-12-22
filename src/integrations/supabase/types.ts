export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "13.0.5"
  }
  public: {
    Tables: {
      contractors: {
        Row: {
          active: string
          city: string
          created_at: string
          email: string | null
          id: string
          name: string
          phone: string
          updated_at: string
        }
        Insert: {
          active?: string
          city: string
          created_at?: string
          email?: string | null
          id?: string
          name: string
          phone: string
          updated_at?: string
        }
        Update: {
          active?: string
          city?: string
          created_at?: string
          email?: string | null
          id?: string
          name?: string
          phone?: string
          updated_at?: string
        }
        Relationships: []
      }
      customer_payments: {
        Row: {
          created_at: string
          customer_id: string | null
          customer_name: string
          due_date: string | null
          id: string
          notes: string | null
          open_debt: number | null
          paid_amount: number
          payment_date: string | null
          payment_method: string | null
          payment_reference: string | null
          status: string
          total_amount: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          customer_id?: string | null
          customer_name: string
          due_date?: string | null
          id?: string
          notes?: string | null
          open_debt?: number | null
          paid_amount?: number
          payment_date?: string | null
          payment_method?: string | null
          payment_reference?: string | null
          status?: string
          total_amount?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          customer_id?: string | null
          customer_name?: string
          due_date?: string | null
          id?: string
          notes?: string | null
          open_debt?: number | null
          paid_amount?: number
          payment_date?: string | null
          payment_method?: string | null
          payment_reference?: string | null
          status?: string
          total_amount?: number
          updated_at?: string
        }
        Relationships: []
      }
      customers: {
        Row: {
          address: string | null
          base44_id: string | null
          branches: Json | null
          city: string | null
          contact_email: string | null
          contact_person: string | null
          created_date: string | null
          credit_limit: number | null
          delivery_zone: string | null
          email: string | null
          id: string
          lat: number | null
          lng: number | null
          name: string
          notes: string | null
          payment_terms: string | null
          phone: string
          region: string | null
          status: string | null
          tax_id: string | null
          type: string | null
          updated_date: string | null
        }
        Insert: {
          address?: string | null
          base44_id?: string | null
          branches?: Json | null
          city?: string | null
          contact_email?: string | null
          contact_person?: string | null
          created_date?: string | null
          credit_limit?: number | null
          delivery_zone?: string | null
          email?: string | null
          id?: string
          lat?: number | null
          lng?: number | null
          name: string
          notes?: string | null
          payment_terms?: string | null
          phone: string
          region?: string | null
          status?: string | null
          tax_id?: string | null
          type?: string | null
          updated_date?: string | null
        }
        Update: {
          address?: string | null
          base44_id?: string | null
          branches?: Json | null
          city?: string | null
          contact_email?: string | null
          contact_person?: string | null
          created_date?: string | null
          credit_limit?: number | null
          delivery_zone?: string | null
          email?: string | null
          id?: string
          lat?: number | null
          lng?: number | null
          name?: string
          notes?: string | null
          payment_terms?: string | null
          phone?: string
          region?: string | null
          status?: string | null
          tax_id?: string | null
          type?: string | null
          updated_date?: string | null
        }
        Relationships: []
      }
      doors_d_rhk: {
        Row: {
          created_at: string
          direction: string
          hardware_addition: number | null
          id: string
          reseller_price: number | null
          size: string
          supplier_price: number | null
          total: number
          type_0096d: number
          type_7126d: number
          type_9001t: number
          type_9016t: number
          type_mr09: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          direction: string
          hardware_addition?: number | null
          id?: string
          reseller_price?: number | null
          size: string
          supplier_price?: number | null
          total?: number
          type_0096d?: number
          type_7126d?: number
          type_9001t?: number
          type_9016t?: number
          type_mr09?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          direction?: string
          hardware_addition?: number | null
          id?: string
          reseller_price?: number | null
          size?: string
          supplier_price?: number | null
          total?: number
          type_0096d?: number
          type_7126d?: number
          type_9001t?: number
          type_9016t?: number
          type_mr09?: number
          updated_at?: string
        }
        Relationships: []
      }
      doors_d100: {
        Row: {
          created_at: string
          direction: string
          hardware_addition: number | null
          id: string
          reseller_price: number | null
          size: string
          supplier_price: number | null
          total: number
          type_0096d: number
          type_7126d: number
          type_9001t: number
          type_9016t: number
          type_mr09: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          direction: string
          hardware_addition?: number | null
          id?: string
          reseller_price?: number | null
          size: string
          supplier_price?: number | null
          total?: number
          type_0096d?: number
          type_7126d?: number
          type_9001t?: number
          type_9016t?: number
          type_mr09?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          direction?: string
          hardware_addition?: number | null
          id?: string
          reseller_price?: number | null
          size?: string
          supplier_price?: number | null
          total?: number
          type_0096d?: number
          type_7126d?: number
          type_9001t?: number
          type_9016t?: number
          type_mr09?: number
          updated_at?: string
        }
        Relationships: []
      }
      doors_d6: {
        Row: {
          created_at: string
          direction: string
          hardware_addition: number | null
          id: string
          reseller_price: number | null
          size: string
          supplier_price: number | null
          total: number
          type_0096d: number
          type_7126d: number
          type_9001t: number
          type_9016t: number
          type_mr09: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          direction: string
          hardware_addition?: number | null
          id?: string
          reseller_price?: number | null
          size: string
          supplier_price?: number | null
          total?: number
          type_0096d?: number
          type_7126d?: number
          type_9001t?: number
          type_9016t?: number
          type_mr09?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          direction?: string
          hardware_addition?: number | null
          id?: string
          reseller_price?: number | null
          size?: string
          supplier_price?: number | null
          total?: number
          type_0096d?: number
          type_7126d?: number
          type_9001t?: number
          type_9016t?: number
          type_mr09?: number
          updated_at?: string
        }
        Relationships: []
      }
      doors_d7: {
        Row: {
          created_at: string
          direction: string
          hardware_addition: number | null
          id: string
          reseller_price: number | null
          size: string
          supplier_price: number | null
          total: number
          type_0096d: number
          type_7126d: number
          type_9001t: number
          type_9016t: number
          type_mr09: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          direction: string
          hardware_addition?: number | null
          id?: string
          reseller_price?: number | null
          size: string
          supplier_price?: number | null
          total?: number
          type_0096d?: number
          type_7126d?: number
          type_9001t?: number
          type_9016t?: number
          type_mr09?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          direction?: string
          hardware_addition?: number | null
          id?: string
          reseller_price?: number | null
          size?: string
          supplier_price?: number | null
          total?: number
          type_0096d?: number
          type_7126d?: number
          type_9001t?: number
          type_9016t?: number
          type_mr09?: number
          updated_at?: string
        }
        Relationships: []
      }
      doors_d80: {
        Row: {
          created_at: string
          direction: string
          hardware_addition: number | null
          id: string
          reseller_price: number | null
          size: string
          supplier_price: number | null
          total: number
          type_0096d: number
          type_7126d: number
          type_9001t: number
          type_9016t: number
          type_mr09: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          direction: string
          hardware_addition?: number | null
          id?: string
          reseller_price?: number | null
          size: string
          supplier_price?: number | null
          total?: number
          type_0096d?: number
          type_7126d?: number
          type_9001t?: number
          type_9016t?: number
          type_mr09?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          direction?: string
          hardware_addition?: number | null
          id?: string
          reseller_price?: number | null
          size?: string
          supplier_price?: number | null
          total?: number
          type_0096d?: number
          type_7126d?: number
          type_9001t?: number
          type_9016t?: number
          type_mr09?: number
          updated_at?: string
        }
        Relationships: []
      }
      doors_d82: {
        Row: {
          created_at: string
          direction: string
          hardware_addition: number | null
          id: string
          reseller_price: number | null
          size: string
          supplier_price: number | null
          total: number
          type_0096d: number
          type_7126d: number
          type_9001t: number
          type_9016t: number
          type_mr09: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          direction: string
          hardware_addition?: number | null
          id?: string
          reseller_price?: number | null
          size: string
          supplier_price?: number | null
          total?: number
          type_0096d?: number
          type_7126d?: number
          type_9001t?: number
          type_9016t?: number
          type_mr09?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          direction?: string
          hardware_addition?: number | null
          id?: string
          reseller_price?: number | null
          size?: string
          supplier_price?: number | null
          total?: number
          type_0096d?: number
          type_7126d?: number
          type_9001t?: number
          type_9016t?: number
          type_mr09?: number
          updated_at?: string
        }
        Relationships: []
      }
      doors_d88: {
        Row: {
          created_at: string
          direction: string
          hardware_addition: number | null
          id: string
          reseller_price: number | null
          size: string
          supplier_price: number | null
          total: number
          type_0096d: number
          type_7126d: number
          type_9001t: number
          type_9016t: number
          type_mr09: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          direction: string
          hardware_addition?: number | null
          id?: string
          reseller_price?: number | null
          size: string
          supplier_price?: number | null
          total?: number
          type_0096d?: number
          type_7126d?: number
          type_9001t?: number
          type_9016t?: number
          type_mr09?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          direction?: string
          hardware_addition?: number | null
          id?: string
          reseller_price?: number | null
          size?: string
          supplier_price?: number | null
          total?: number
          type_0096d?: number
          type_7126d?: number
          type_9001t?: number
          type_9016t?: number
          type_mr09?: number
          updated_at?: string
        }
        Relationships: []
      }
      driver_payments: {
        Row: {
          base_salary: number | null
          base44_driver_id: string | null
          base44_id: string | null
          bonuses: number | null
          created_date: string | null
          days_worked: number | null
          deductions: number | null
          driver_id: string | null
          driver_name: string | null
          id: string
          notes: string | null
          payment_status: string | null
          period_end: string
          period_start: string
          routes_completed: number | null
          total_boxes_delivered: number | null
          total_payment: number | null
          updated_date: string | null
        }
        Insert: {
          base_salary?: number | null
          base44_driver_id?: string | null
          base44_id?: string | null
          bonuses?: number | null
          created_date?: string | null
          days_worked?: number | null
          deductions?: number | null
          driver_id?: string | null
          driver_name?: string | null
          id?: string
          notes?: string | null
          payment_status?: string | null
          period_end: string
          period_start: string
          routes_completed?: number | null
          total_boxes_delivered?: number | null
          total_payment?: number | null
          updated_date?: string | null
        }
        Update: {
          base_salary?: number | null
          base44_driver_id?: string | null
          base44_id?: string | null
          bonuses?: number | null
          created_date?: string | null
          days_worked?: number | null
          deductions?: number | null
          driver_id?: string | null
          driver_name?: string | null
          id?: string
          notes?: string | null
          payment_status?: string | null
          period_end?: string
          period_start?: string
          routes_completed?: number | null
          total_boxes_delivered?: number | null
          total_payment?: number | null
          updated_date?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "driver_payments_driver_id_fkey"
            columns: ["driver_id"]
            isOneToOne: false
            referencedRelation: "drivers"
            referencedColumns: ["id"]
          },
        ]
      }
      driver_work_logs: {
        Row: {
          base44_driver_id: string | null
          base44_id: string | null
          created_date: string | null
          date: string
          driver_id: string | null
          driver_name: string | null
          hours_worked: number | null
          id: string
          notes: string | null
          status: string | null
          updated_date: string | null
        }
        Insert: {
          base44_driver_id?: string | null
          base44_id?: string | null
          created_date?: string | null
          date: string
          driver_id?: string | null
          driver_name?: string | null
          hours_worked?: number | null
          id?: string
          notes?: string | null
          status?: string | null
          updated_date?: string | null
        }
        Update: {
          base44_driver_id?: string | null
          base44_id?: string | null
          created_date?: string | null
          date?: string
          driver_id?: string | null
          driver_name?: string | null
          hours_worked?: number | null
          id?: string
          notes?: string | null
          status?: string | null
          updated_date?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "driver_work_logs_driver_id_fkey"
            columns: ["driver_id"]
            isOneToOne: false
            referencedRelation: "drivers"
            referencedColumns: ["id"]
          },
        ]
      }
      drivers: {
        Row: {
          address: string | null
          available_days: Json | null
          bank_account: string | null
          bank_branch: string | null
          bank_name: string | null
          base44_id: string | null
          city: string | null
          created_date: string | null
          daily_rate: number | null
          delivery_zone: string | null
          email: string | null
          end_date: string | null
          end_time: string | null
          hourly_rate: number | null
          id: string
          id_number: string | null
          license_number: string | null
          max_capacity: number | null
          name: string
          notes: string | null
          phone: string
          preferred_zones: Json | null
          start_date: string | null
          start_time: string | null
          status: string | null
          updated_date: string | null
          vehicle_number: string | null
          vehicle_type: string | null
        }
        Insert: {
          address?: string | null
          available_days?: Json | null
          bank_account?: string | null
          bank_branch?: string | null
          bank_name?: string | null
          base44_id?: string | null
          city?: string | null
          created_date?: string | null
          daily_rate?: number | null
          delivery_zone?: string | null
          email?: string | null
          end_date?: string | null
          end_time?: string | null
          hourly_rate?: number | null
          id?: string
          id_number?: string | null
          license_number?: string | null
          max_capacity?: number | null
          name: string
          notes?: string | null
          phone: string
          preferred_zones?: Json | null
          start_date?: string | null
          start_time?: string | null
          status?: string | null
          updated_date?: string | null
          vehicle_number?: string | null
          vehicle_type?: string | null
        }
        Update: {
          address?: string | null
          available_days?: Json | null
          bank_account?: string | null
          bank_branch?: string | null
          bank_name?: string | null
          base44_id?: string | null
          city?: string | null
          created_date?: string | null
          daily_rate?: number | null
          delivery_zone?: string | null
          email?: string | null
          end_date?: string | null
          end_time?: string | null
          hourly_rate?: number | null
          id?: string
          id_number?: string | null
          license_number?: string | null
          max_capacity?: number | null
          name?: string
          notes?: string | null
          phone?: string
          preferred_zones?: Json | null
          start_date?: string | null
          start_time?: string | null
          status?: string | null
          updated_date?: string | null
          vehicle_number?: string | null
          vehicle_type?: string | null
        }
        Relationships: []
      }
      frame_heads_130: {
        Row: {
          created_at: string
          id: string
          size: number
          total: number
          type_0096d: number
          type_7126d: number
          type_9001t: number
          type_9016t: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          size: number
          total?: number
          type_0096d?: number
          type_7126d?: number
          type_9001t?: number
          type_9016t?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          size?: number
          total?: number
          type_0096d?: number
          type_7126d?: number
          type_9001t?: number
          type_9016t?: number
          updated_at?: string
        }
        Relationships: []
      }
      frame_heads_240: {
        Row: {
          created_at: string
          id: string
          size: number
          total: number
          type_0096d: number
          type_7126d: number
          type_9001t: number
          type_9016t: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          size: number
          total?: number
          type_0096d?: number
          type_7126d?: number
          type_9001t?: number
          type_9016t?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          size?: number
          total?: number
          type_0096d?: number
          type_7126d?: number
          type_9001t?: number
          type_9016t?: number
          updated_at?: string
        }
        Relationships: []
      }
      frame_legs_130: {
        Row: {
          created_at: string
          direction: string
          id: string
          total: number
          type_0096d: number
          type_7126d: number
          type_9001t: number
          type_9016t: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          direction: string
          id?: string
          total?: number
          type_0096d?: number
          type_7126d?: number
          type_9001t?: number
          type_9016t?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          direction?: string
          id?: string
          total?: number
          type_0096d?: number
          type_7126d?: number
          type_9001t?: number
          type_9016t?: number
          updated_at?: string
        }
        Relationships: []
      }
      frame_legs_240: {
        Row: {
          created_at: string
          direction: string
          id: string
          total: number
          type_0096d: number
          type_7126d: number
          type_9001t: number
          type_9016t: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          direction: string
          id?: string
          total?: number
          type_0096d?: number
          type_7126d?: number
          type_9001t?: number
          type_9016t?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          direction?: string
          id?: string
          total?: number
          type_0096d?: number
          type_7126d?: number
          type_9001t?: number
          type_9016t?: number
          updated_at?: string
        }
        Relationships: []
      }
      hardware_inventory: {
        Row: {
          color: string
          created_at: string
          hardware_type: string
          id: string
          quantity: number
          reseller_price: number | null
          supplier_price: number | null
          updated_at: string
        }
        Insert: {
          color: string
          created_at?: string
          hardware_type: string
          id?: string
          quantity?: number
          reseller_price?: number | null
          supplier_price?: number | null
          updated_at?: string
        }
        Update: {
          color?: string
          created_at?: string
          hardware_type?: string
          id?: string
          quantity?: number
          reseller_price?: number | null
          supplier_price?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      inserts_150: {
        Row: {
          created_at: string
          id: string
          size: number
          total: number
          type_7126: number
          type_9016: number
          type_mr09: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          size: number
          total?: number
          type_7126?: number
          type_9016?: number
          type_mr09?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          size?: number
          total?: number
          type_7126?: number
          type_9016?: number
          type_mr09?: number
          updated_at?: string
        }
        Relationships: []
      }
      loading_points: {
        Row: {
          address: string | null
          base44_id: string | null
          capacity: number | null
          contact_person: string | null
          created_date: string | null
          id: string
          location: string | null
          name: string
          opening_hours: string | null
          phone: string | null
          region: string | null
          updated_date: string | null
        }
        Insert: {
          address?: string | null
          base44_id?: string | null
          capacity?: number | null
          contact_person?: string | null
          created_date?: string | null
          id?: string
          location?: string | null
          name: string
          opening_hours?: string | null
          phone?: string | null
          region?: string | null
          updated_date?: string | null
        }
        Update: {
          address?: string | null
          base44_id?: string | null
          capacity?: number | null
          contact_person?: string | null
          created_date?: string | null
          id?: string
          location?: string | null
          name?: string
          opening_hours?: string | null
          phone?: string | null
          region?: string | null
          updated_date?: string | null
        }
        Relationships: []
      }
      locking_products_inventory: {
        Row: {
          created_at: string
          id: string
          item_type: string
          quantity: number
          reseller_price: number | null
          supplier_price: number | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          item_type: string
          quantity?: number
          reseller_price?: number | null
          supplier_price?: number | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          item_type?: string
          quantity?: number
          reseller_price?: number | null
          supplier_price?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      order_groups: {
        Row: {
          created_at: string
          group_number: string
          id: string
          status: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          group_number: string
          id?: string
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          group_number?: string
          id?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      orders: {
        Row: {
          base44_customer_id: string | null
          base44_id: string | null
          box_weight: string | null
          boxes_delivered: number | null
          boxes_ordered: number | null
          branch_address: string | null
          branch_city: string | null
          branch_id: string | null
          branch_name: string | null
          contact_name: string | null
          contact_phone: string | null
          created_date: string | null
          customer_id: string | null
          customer_name: string | null
          delivery_address: string | null
          delivery_city: string | null
          delivery_date: string | null
          delivery_priority: string | null
          delivery_route: string | null
          delivery_time: string | null
          discount: number | null
          discount_reason: string | null
          id: string
          items: Json | null
          lat: number | null
          lng: number | null
          notes: string | null
          order_date: string
          paid_amount: number | null
          payment_method: string | null
          payment_reference: string | null
          payment_status: string | null
          special_instructions: string | null
          status: string | null
          total_amount: number | null
          updated_date: string | null
        }
        Insert: {
          base44_customer_id?: string | null
          base44_id?: string | null
          box_weight?: string | null
          boxes_delivered?: number | null
          boxes_ordered?: number | null
          branch_address?: string | null
          branch_city?: string | null
          branch_id?: string | null
          branch_name?: string | null
          contact_name?: string | null
          contact_phone?: string | null
          created_date?: string | null
          customer_id?: string | null
          customer_name?: string | null
          delivery_address?: string | null
          delivery_city?: string | null
          delivery_date?: string | null
          delivery_priority?: string | null
          delivery_route?: string | null
          delivery_time?: string | null
          discount?: number | null
          discount_reason?: string | null
          id?: string
          items?: Json | null
          lat?: number | null
          lng?: number | null
          notes?: string | null
          order_date?: string
          paid_amount?: number | null
          payment_method?: string | null
          payment_reference?: string | null
          payment_status?: string | null
          special_instructions?: string | null
          status?: string | null
          total_amount?: number | null
          updated_date?: string | null
        }
        Update: {
          base44_customer_id?: string | null
          base44_id?: string | null
          box_weight?: string | null
          boxes_delivered?: number | null
          boxes_ordered?: number | null
          branch_address?: string | null
          branch_city?: string | null
          branch_id?: string | null
          branch_name?: string | null
          contact_name?: string | null
          contact_phone?: string | null
          created_date?: string | null
          customer_id?: string | null
          customer_name?: string | null
          delivery_address?: string | null
          delivery_city?: string | null
          delivery_date?: string | null
          delivery_priority?: string | null
          delivery_route?: string | null
          delivery_time?: string | null
          discount?: number | null
          discount_reason?: string | null
          id?: string
          items?: Json | null
          lat?: number | null
          lng?: number | null
          notes?: string | null
          order_date?: string
          paid_amount?: number | null
          payment_method?: string | null
          payment_reference?: string | null
          payment_status?: string | null
          special_instructions?: string | null
          status?: string | null
          total_amount?: number | null
          updated_date?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "orders_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      price_closings: {
        Row: {
          base44_id: string | null
          base44_product_id: string | null
          closing_type: string | null
          created_date: string | null
          from_date: string
          id: string
          max_quantity: number | null
          min_quantity: number | null
          notes: string | null
          price_per_box: number | null
          price_per_unit: number | null
          product_id: string | null
          product_name: string | null
          status: string | null
          supplier_name: string
          to_date: string
          unit: string | null
          updated_date: string | null
        }
        Insert: {
          base44_id?: string | null
          base44_product_id?: string | null
          closing_type?: string | null
          created_date?: string | null
          from_date: string
          id?: string
          max_quantity?: number | null
          min_quantity?: number | null
          notes?: string | null
          price_per_box?: number | null
          price_per_unit?: number | null
          product_id?: string | null
          product_name?: string | null
          status?: string | null
          supplier_name: string
          to_date: string
          unit?: string | null
          updated_date?: string | null
        }
        Update: {
          base44_id?: string | null
          base44_product_id?: string | null
          closing_type?: string | null
          created_date?: string | null
          from_date?: string
          id?: string
          max_quantity?: number | null
          min_quantity?: number | null
          notes?: string | null
          price_per_box?: number | null
          price_per_unit?: number | null
          product_id?: string | null
          product_name?: string | null
          status?: string | null
          supplier_name?: string
          to_date?: string
          unit?: string | null
          updated_date?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "price_closings_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          barcode: string | null
          base44_id: string | null
          category: string | null
          created_date: string | null
          id: string
          image_url: string | null
          is_active: boolean | null
          min_stock: number | null
          name: string
          price_per_unit: number | null
          purchase_price: number | null
          season_end: string | null
          season_start: string | null
          sku: string | null
          stock_quantity: number | null
          supplier: string | null
          unit: string | null
          updated_date: string | null
          weight_per_unit: number | null
        }
        Insert: {
          barcode?: string | null
          base44_id?: string | null
          category?: string | null
          created_date?: string | null
          id?: string
          image_url?: string | null
          is_active?: boolean | null
          min_stock?: number | null
          name: string
          price_per_unit?: number | null
          purchase_price?: number | null
          season_end?: string | null
          season_start?: string | null
          sku?: string | null
          stock_quantity?: number | null
          supplier?: string | null
          unit?: string | null
          updated_date?: string | null
          weight_per_unit?: number | null
        }
        Update: {
          barcode?: string | null
          base44_id?: string | null
          category?: string | null
          created_date?: string | null
          id?: string
          image_url?: string | null
          is_active?: boolean | null
          min_stock?: number | null
          name?: string
          price_per_unit?: number | null
          purchase_price?: number | null
          season_end?: string | null
          season_start?: string | null
          sku?: string | null
          stock_quantity?: number | null
          supplier?: string | null
          unit?: string | null
          updated_date?: string | null
          weight_per_unit?: number | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          display_name: string | null
          email: string | null
          id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          display_name?: string | null
          email?: string | null
          id?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          display_name?: string | null
          email?: string | null
          id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      pull_handles_inventory: {
        Row: {
          color: string
          created_at: string
          handle_type: string
          id: string
          quantity: number
          reseller_price: number | null
          supplier_price: number | null
          updated_at: string
        }
        Insert: {
          color: string
          created_at?: string
          handle_type: string
          id?: string
          quantity?: number
          reseller_price?: number | null
          supplier_price?: number | null
          updated_at?: string
        }
        Update: {
          color?: string
          created_at?: string
          handle_type?: string
          id?: string
          quantity?: number
          reseller_price?: number | null
          supplier_price?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      purchases: {
        Row: {
          base44_id: string | null
          created_date: string | null
          from_date: string | null
          id: string
          items: Json | null
          notes: string | null
          payment_amount: number | null
          payment_date: string | null
          payment_method: string | null
          payment_reference: string | null
          payment_status: string | null
          purchase_date: string
          purchase_number: string | null
          supplier_name: string
          to_date: string | null
          total_amount: number | null
          updated_date: string | null
        }
        Insert: {
          base44_id?: string | null
          created_date?: string | null
          from_date?: string | null
          id?: string
          items?: Json | null
          notes?: string | null
          payment_amount?: number | null
          payment_date?: string | null
          payment_method?: string | null
          payment_reference?: string | null
          payment_status?: string | null
          purchase_date?: string
          purchase_number?: string | null
          supplier_name: string
          to_date?: string | null
          total_amount?: number | null
          updated_date?: string | null
        }
        Update: {
          base44_id?: string | null
          created_date?: string | null
          from_date?: string | null
          id?: string
          items?: Json | null
          notes?: string | null
          payment_amount?: number | null
          payment_date?: string | null
          payment_method?: string | null
          payment_reference?: string | null
          payment_status?: string | null
          purchase_date?: string
          purchase_number?: string | null
          supplier_name?: string
          to_date?: string | null
          total_amount?: number | null
          updated_date?: string | null
        }
        Relationships: []
      }
      route_map_data: {
        Row: {
          base44_id: string | null
          base44_route_id: string | null
          bounds: Json | null
          center_lat: number | null
          center_lng: number | null
          created_date: string | null
          directions: Json | null
          distance_matrix: Json | null
          driver_name: string | null
          end_location: Json | null
          error_message: string | null
          id: string
          legs: Json | null
          loading_point_lat: number | null
          loading_point_lng: number | null
          loading_point_name: string | null
          optimization_status: string | null
          overview_polyline: string | null
          polyline: string | null
          route_date: string | null
          route_id: string | null
          route_name: string | null
          start_location: Json | null
          status: string | null
          stops: Json | null
          total_distance: number | null
          total_duration: number | null
          updated_date: string | null
          waypoints: Json | null
          zoom_level: number | null
        }
        Insert: {
          base44_id?: string | null
          base44_route_id?: string | null
          bounds?: Json | null
          center_lat?: number | null
          center_lng?: number | null
          created_date?: string | null
          directions?: Json | null
          distance_matrix?: Json | null
          driver_name?: string | null
          end_location?: Json | null
          error_message?: string | null
          id?: string
          legs?: Json | null
          loading_point_lat?: number | null
          loading_point_lng?: number | null
          loading_point_name?: string | null
          optimization_status?: string | null
          overview_polyline?: string | null
          polyline?: string | null
          route_date?: string | null
          route_id?: string | null
          route_name?: string | null
          start_location?: Json | null
          status?: string | null
          stops?: Json | null
          total_distance?: number | null
          total_duration?: number | null
          updated_date?: string | null
          waypoints?: Json | null
          zoom_level?: number | null
        }
        Update: {
          base44_id?: string | null
          base44_route_id?: string | null
          bounds?: Json | null
          center_lat?: number | null
          center_lng?: number | null
          created_date?: string | null
          directions?: Json | null
          distance_matrix?: Json | null
          driver_name?: string | null
          end_location?: Json | null
          error_message?: string | null
          id?: string
          legs?: Json | null
          loading_point_lat?: number | null
          loading_point_lng?: number | null
          loading_point_name?: string | null
          optimization_status?: string | null
          overview_polyline?: string | null
          polyline?: string | null
          route_date?: string | null
          route_id?: string | null
          route_name?: string | null
          start_location?: Json | null
          status?: string | null
          stops?: Json | null
          total_distance?: number | null
          total_duration?: number | null
          updated_date?: string | null
          waypoints?: Json | null
          zoom_level?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "route_map_data_route_id_fkey"
            columns: ["route_id"]
            isOneToOne: false
            referencedRelation: "routes"
            referencedColumns: ["id"]
          },
        ]
      }
      route_optimization_config: {
        Row: {
          avoid_zones: Json | null
          created_date: string | null
          description: string | null
          end_time: string | null
          id: string
          is_active: boolean | null
          max_boxes_per_route: number | null
          max_route_duration: number | null
          max_stops_per_route: number | null
          max_weight_per_route: number | null
          name: string
          priority_zones: Json | null
          start_time: string | null
          updated_date: string | null
          vehicle_types: Json | null
        }
        Insert: {
          avoid_zones?: Json | null
          created_date?: string | null
          description?: string | null
          end_time?: string | null
          id?: string
          is_active?: boolean | null
          max_boxes_per_route?: number | null
          max_route_duration?: number | null
          max_stops_per_route?: number | null
          max_weight_per_route?: number | null
          name: string
          priority_zones?: Json | null
          start_time?: string | null
          updated_date?: string | null
          vehicle_types?: Json | null
        }
        Update: {
          avoid_zones?: Json | null
          created_date?: string | null
          description?: string | null
          end_time?: string | null
          id?: string
          is_active?: boolean | null
          max_boxes_per_route?: number | null
          max_route_duration?: number | null
          max_stops_per_route?: number | null
          max_weight_per_route?: number | null
          name?: string
          priority_zones?: Json | null
          start_time?: string | null
          updated_date?: string | null
          vehicle_types?: Json | null
        }
        Relationships: []
      }
      route_results: {
        Row: {
          algorithm_used: string | null
          config_id: string | null
          created_date: string | null
          distance_saved: number | null
          error_message: string | null
          id: string
          optimization_date: string | null
          optimization_score: number | null
          optimized_distance: number | null
          optimized_duration: number | null
          optimized_stops: Json | null
          original_distance: number | null
          original_duration: number | null
          original_stops: Json | null
          route_id: string | null
          status: string | null
          time_saved: number | null
          updated_date: string | null
        }
        Insert: {
          algorithm_used?: string | null
          config_id?: string | null
          created_date?: string | null
          distance_saved?: number | null
          error_message?: string | null
          id?: string
          optimization_date?: string | null
          optimization_score?: number | null
          optimized_distance?: number | null
          optimized_duration?: number | null
          optimized_stops?: Json | null
          original_distance?: number | null
          original_duration?: number | null
          original_stops?: Json | null
          route_id?: string | null
          status?: string | null
          time_saved?: number | null
          updated_date?: string | null
        }
        Update: {
          algorithm_used?: string | null
          config_id?: string | null
          created_date?: string | null
          distance_saved?: number | null
          error_message?: string | null
          id?: string
          optimization_date?: string | null
          optimization_score?: number | null
          optimized_distance?: number | null
          optimized_duration?: number | null
          optimized_stops?: Json | null
          original_distance?: number | null
          original_duration?: number | null
          original_stops?: Json | null
          route_id?: string | null
          status?: string | null
          time_saved?: number | null
          updated_date?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "route_results_config_id_fkey"
            columns: ["config_id"]
            isOneToOne: false
            referencedRelation: "route_optimization_config"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "route_results_route_id_fkey"
            columns: ["route_id"]
            isOneToOne: false
            referencedRelation: "routes"
            referencedColumns: ["id"]
          },
        ]
      }
      routes: {
        Row: {
          actual_duration: number | null
          base44_driver_id: string | null
          base44_id: string | null
          boxes_delivered: number | null
          boxes_loaded: number | null
          cash_collected: number | null
          completed_stops: number | null
          created_date: string | null
          driver_id: string | null
          driver_name: string | null
          end_time: string | null
          estimated_duration: number | null
          id: string
          loading_point: string | null
          loading_time: string | null
          notes: string | null
          optimization_score: number | null
          return_time: string | null
          route_date: string
          route_name: string
          start_time: string | null
          status: string | null
          stops: Json | null
          total_distance: number | null
          total_orders: number | null
          total_stops: number | null
          total_weight: number | null
          updated_date: string | null
          vehicle_capacity: number | null
        }
        Insert: {
          actual_duration?: number | null
          base44_driver_id?: string | null
          base44_id?: string | null
          boxes_delivered?: number | null
          boxes_loaded?: number | null
          cash_collected?: number | null
          completed_stops?: number | null
          created_date?: string | null
          driver_id?: string | null
          driver_name?: string | null
          end_time?: string | null
          estimated_duration?: number | null
          id?: string
          loading_point?: string | null
          loading_time?: string | null
          notes?: string | null
          optimization_score?: number | null
          return_time?: string | null
          route_date?: string
          route_name: string
          start_time?: string | null
          status?: string | null
          stops?: Json | null
          total_distance?: number | null
          total_orders?: number | null
          total_stops?: number | null
          total_weight?: number | null
          updated_date?: string | null
          vehicle_capacity?: number | null
        }
        Update: {
          actual_duration?: number | null
          base44_driver_id?: string | null
          base44_id?: string | null
          boxes_delivered?: number | null
          boxes_loaded?: number | null
          cash_collected?: number | null
          completed_stops?: number | null
          created_date?: string | null
          driver_id?: string | null
          driver_name?: string | null
          end_time?: string | null
          estimated_duration?: number | null
          id?: string
          loading_point?: string | null
          loading_time?: string | null
          notes?: string | null
          optimization_score?: number | null
          return_time?: string | null
          route_date?: string
          route_name?: string
          start_time?: string | null
          status?: string | null
          stops?: Json | null
          total_distance?: number | null
          total_orders?: number | null
          total_stops?: number | null
          total_weight?: number | null
          updated_date?: string | null
          vehicle_capacity?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "routes_driver_id_fkey"
            columns: ["driver_id"]
            isOneToOne: false
            referencedRelation: "drivers"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_movements: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          movement_date: string
          movement_type: string
          notes: string | null
          order_id: string | null
          partner_name: string | null
          partner_type: string | null
          product_id: string | null
          product_name: string
          product_type: string
          quantity: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          movement_date?: string
          movement_type: string
          notes?: string | null
          order_id?: string | null
          partner_name?: string | null
          partner_type?: string | null
          product_id?: string | null
          product_name: string
          product_type: string
          quantity: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          movement_date?: string
          movement_type?: string
          notes?: string | null
          order_id?: string | null
          partner_name?: string | null
          partner_type?: string | null
          product_id?: string | null
          product_name?: string
          product_type?: string
          quantity?: number
          updated_at?: string
        }
        Relationships: []
      }
      sub_orders: {
        Row: {
          active_door_direction: string | null
          active_door_height: number | null
          active_door_type: string | null
          active_door_width: number | null
          active_louvre_type: string | null
          casing_f: number | null
          casing_x: number | null
          casing_y: number | null
          casing_z: number | null
          created_at: string
          fixed_door_direction: string | null
          fixed_door_height: number | null
          fixed_door_type: string | null
          fixed_door_width: number | null
          fixed_louvre_type: string | null
          frame_color: string | null
          frame_front: string | null
          frame_head: string | null
          frame_height: number | null
          frame_option: string | null
          frame_type: string | null
          full_order_number: string
          hinge_side: string | null
          id: string
          insert_color_1: string | null
          insert_color_2: string | null
          insert_height: number | null
          insert_width: number | null
          installer_price: number
          measurement_type: string | null
          notes: string | null
          opening_direction: string | null
          order_group_id: string
          partner_name: string
          partner_type: string
          price: number
          product_category: string
          quantity: number
          status: string
          sub_number: number
          updated_at: string
        }
        Insert: {
          active_door_direction?: string | null
          active_door_height?: number | null
          active_door_type?: string | null
          active_door_width?: number | null
          active_louvre_type?: string | null
          casing_f?: number | null
          casing_x?: number | null
          casing_y?: number | null
          casing_z?: number | null
          created_at?: string
          fixed_door_direction?: string | null
          fixed_door_height?: number | null
          fixed_door_type?: string | null
          fixed_door_width?: number | null
          fixed_louvre_type?: string | null
          frame_color?: string | null
          frame_front?: string | null
          frame_head?: string | null
          frame_height?: number | null
          frame_option?: string | null
          frame_type?: string | null
          full_order_number: string
          hinge_side?: string | null
          id?: string
          insert_color_1?: string | null
          insert_color_2?: string | null
          insert_height?: number | null
          insert_width?: number | null
          installer_price?: number
          measurement_type?: string | null
          notes?: string | null
          opening_direction?: string | null
          order_group_id: string
          partner_name: string
          partner_type: string
          price?: number
          product_category: string
          quantity?: number
          status?: string
          sub_number: number
          updated_at?: string
        }
        Update: {
          active_door_direction?: string | null
          active_door_height?: number | null
          active_door_type?: string | null
          active_door_width?: number | null
          active_louvre_type?: string | null
          casing_f?: number | null
          casing_x?: number | null
          casing_y?: number | null
          casing_z?: number | null
          created_at?: string
          fixed_door_direction?: string | null
          fixed_door_height?: number | null
          fixed_door_type?: string | null
          fixed_door_width?: number | null
          fixed_louvre_type?: string | null
          frame_color?: string | null
          frame_front?: string | null
          frame_head?: string | null
          frame_height?: number | null
          frame_option?: string | null
          frame_type?: string | null
          full_order_number?: string
          hinge_side?: string | null
          id?: string
          insert_color_1?: string | null
          insert_color_2?: string | null
          insert_height?: number | null
          insert_width?: number | null
          installer_price?: number
          measurement_type?: string | null
          notes?: string | null
          opening_direction?: string | null
          order_group_id?: string
          partner_name?: string
          partner_type?: string
          price?: number
          product_category?: string
          quantity?: number
          status?: string
          sub_number?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sub_orders_order_group_id_fkey"
            columns: ["order_group_id"]
            isOneToOne: false
            referencedRelation: "order_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_payments: {
        Row: {
          created_at: string
          due_date: string | null
          id: string
          invoice_number: string | null
          notes: string | null
          open_debt: number | null
          paid_amount: number
          payment_date: string | null
          payment_method: string | null
          payment_reference: string | null
          status: string
          supplier_id: string | null
          supplier_name: string
          total_amount: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          due_date?: string | null
          id?: string
          invoice_number?: string | null
          notes?: string | null
          open_debt?: number | null
          paid_amount?: number
          payment_date?: string | null
          payment_method?: string | null
          payment_reference?: string | null
          status?: string
          supplier_id?: string | null
          supplier_name: string
          total_amount?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          due_date?: string | null
          id?: string
          invoice_number?: string | null
          notes?: string | null
          open_debt?: number | null
          paid_amount?: number
          payment_date?: string | null
          payment_method?: string | null
          payment_reference?: string | null
          status?: string
          supplier_id?: string | null
          supplier_name?: string
          total_amount?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "supplier_payments_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      suppliers: {
        Row: {
          active: string
          city: string
          created_at: string
          email: string | null
          id: string
          name: string
          phone: string
          updated_at: string
        }
        Insert: {
          active?: string
          city: string
          created_at?: string
          email?: string | null
          id?: string
          name: string
          phone: string
          updated_at?: string
        }
        Update: {
          active?: string
          city?: string
          created_at?: string
          email?: string | null
          id?: string
          name?: string
          phone?: string
          updated_at?: string
        }
        Relationships: []
      }
      wastage: {
        Row: {
          base44_id: string | null
          base44_product_id: string | null
          created_date: string | null
          estimated_loss: number | null
          id: string
          location: string | null
          notes: string | null
          product_id: string | null
          product_name: string | null
          quantity: number | null
          reason: string | null
          report_date: string
          unit: string | null
          updated_date: string | null
        }
        Insert: {
          base44_id?: string | null
          base44_product_id?: string | null
          created_date?: string | null
          estimated_loss?: number | null
          id?: string
          location?: string | null
          notes?: string | null
          product_id?: string | null
          product_name?: string | null
          quantity?: number | null
          reason?: string | null
          report_date?: string
          unit?: string | null
          updated_date?: string | null
        }
        Update: {
          base44_id?: string | null
          base44_product_id?: string | null
          created_date?: string | null
          estimated_loss?: number | null
          id?: string
          location?: string | null
          notes?: string | null
          product_id?: string | null
          product_name?: string | null
          quantity?: number | null
          reason?: string | null
          report_date?: string
          unit?: string | null
          updated_date?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "wastage_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
