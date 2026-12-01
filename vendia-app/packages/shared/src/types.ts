export interface PaginationMeta {
  current_page: number;
  from: number;
  last_page: number;
  per_page: number;
  to: number;
  total: number;
}

export interface Customer {
  id: number;
  name: string;
  first_name?: string | null;
  last_name?: string | null;
  company_name?: string | null;
  is_company?: boolean;
  contact_name?: string | null;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  tax_id?: string | null;
  line_id?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface Employee {
  id: number;
  name: string;
  first_name?: string | null;
  last_name?: string | null;
  role: string;
  position?: string | null;
  id_card?: string | null;
  base_salary?: string | number | null;
  start_date?: string | null;
}

export interface SalaryRecord {
  id: number;
  user_id: number;
  period: string;
  base_salary: string | number;
  allowance: string | number;
  overtime: string | number;
  other_income: string | number;
  social_security: string | number;
  insurance: string | number;
  tax: string | number;
  other_deduction: string | number;
  notes?: string | null;
  total_income?: string | number;
  total_deduction?: string | number;
  net_salary?: string | number;
  user?: Employee;
  created_at?: string;
  updated_at?: string;
}

