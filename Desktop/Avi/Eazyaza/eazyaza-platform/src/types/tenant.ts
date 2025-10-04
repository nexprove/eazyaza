import { HttpTypes } from "@medusajs/framework/types"

// User types for authentication
export interface AuthenticatedUser {
  id: string
  email?: string
  first_name?: string
  last_name?: string
  is_super_admin?: boolean
}

// Tenant data structure
export interface TenantData {
  id: string
  name: string
  subdomain: string
  status: 'active' | 'inactive' | 'suspended'
  default_currency: string
  created_at?: string
  updated_at?: string
}

// Tenant user relationship
export interface TenantUser {
  id: string
  user_id: string
  tenant_id: string
  role: 'owner' | 'admin' | 'manager' | 'staff'
  created_at: string
  updated_at: string
}

// Cart types extending Medusa's base types
export interface TenantCart {
  id: string
  tenant_id: string
  customer_id?: string
  session_id?: string
  region_id?: string
  currency_code?: string
  items?: TenantCartItem[]
  total?: number
  subtotal?: number
  tax_total?: number
  shipping_total?: number
  shipping_address?: any
  billing_address?: any
  payment_collection?: {
    status: string
    [key: string]: any
  }
  created_at?: string
  updated_at?: string
  metadata?: {
    tenant_id: string
    [key: string]: any
  }
}

export interface TenantCartItem {
  id: string
  cart_id: string
  product_id: string
  variant_id: string
  quantity: number
  unit_price: number
  total: number
  title: string
  cart?: any
  requires_shipping?: boolean
  is_discountable?: boolean
  is_tax_inclusive?: boolean
  metadata?: {
    [key: string]: any
  }
}

// API Request/Response types
export interface TenantCartCreateRequest {
  customer_id?: string
  session_id?: string
  region_id?: string
  currency_code?: string
  sales_channel_id?: string
  metadata?: {
    [key: string]: any
  }
}

export interface TenantCartResponse {
  cart: TenantCart | null
  success: boolean
  status?: string
  error?: string
  message?: string
}

export interface TenantLineItemRequest {
  product_id: string
  variant_id: string
  quantity: number
  metadata?: {
    [key: string]: any
  }
}

export interface TenantLineItemUpdateRequest {
  quantity?: number
  metadata?: {
    [key: string]: any
  }
}

// Service types
export interface TenantContext {
  tenantId: string
  tenantRole?: string
  isSuperAdmin?: boolean
  tenantData?: TenantData
}

// Query parameter types
export interface TenantCartQueryParams {
  expand?: string
  fields?: string
  limit?: number
  offset?: number
  customer_id?: string
}

// Container registration types for DI
export type TenantResolver<T> = () => T

// Error types
export interface TenantError {
  code: string
  message: string
  type: 'TENANT_NOT_FOUND' | 'UNAUTHORIZED' | 'VALIDATION_ERROR' | 'INTERNAL_ERROR'
}