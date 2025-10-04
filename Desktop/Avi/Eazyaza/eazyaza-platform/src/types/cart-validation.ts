import { z } from 'zod'

// Cart Line Item Request Validation
export const CartLineItemRequestSchema = z.object({
  product_id: z.string().uuid('Product ID must be a valid UUID'),
  variant_id: z.string().uuid('Variant ID must be a valid UUID').optional(),
  quantity: z.number()
    .int('Quantity must be an integer')
    .min(1, 'Quantity must be at least 1')
    .max(999, 'Quantity cannot exceed 999'),
  metadata: z.record(z.string(), z.any()).optional()
})

export type CartLineItemRequest = z.infer<typeof CartLineItemRequestSchema>

// Cart Update Request Validation
export const CartUpdateRequestSchema = z.object({
  customer_id: z.string().uuid('Customer ID must be a valid UUID').optional(),
  session_id: z.string().optional(),
  email: z.string().email('Email must be valid').optional(),
  shipping_address_id: z.string().uuid().optional(),
  billing_address_id: z.string().uuid().optional(),
  region_id: z.string().uuid().optional(),
  discount_codes: z.array(z.string()).optional(),
  metadata: z.record(z.string(), z.any()).optional()
})

export type CartUpdateRequest = z.infer<typeof CartUpdateRequestSchema>

// Line Item Update Request Validation
export const LineItemUpdateRequestSchema = z.object({
  quantity: z.number()
    .int('Quantity must be an integer')
    .min(0, 'Quantity must be 0 or greater')
    .max(999, 'Quantity cannot exceed 999'),
  metadata: z.record(z.string(), z.any()).optional()
})

export type LineItemUpdateRequest = z.infer<typeof LineItemUpdateRequestSchema>

// Cart Creation Request Validation
export const CartCreationRequestSchema = z.object({
  customer_id: z.string().uuid('Customer ID must be a valid UUID').optional(),
  session_id: z.string().min(1, 'Session ID is required for guest carts').optional(),
  region_id: z.string().uuid('Region ID must be a valid UUID').optional(),
  sales_channel_id: z.string().uuid().optional(),
  metadata: z.record(z.string(), z.any()).optional()
}).refine(
  (data) => data.customer_id || data.session_id,
  {
    message: "Either customer_id or session_id must be provided",
    path: ["customer_id", "session_id"]
  }
)

export type CartCreationRequest = z.infer<typeof CartCreationRequestSchema>

// Cart Query Parameters Validation
export const CartQueryParamsSchema = z.object({
  fields: z.string().optional(),
  expand: z.string().optional(),
  currency_code: z.string().length(3, 'Currency code must be 3 characters').optional()
})

export type CartQueryParams = z.infer<typeof CartQueryParamsSchema>

// Cart Response Types
export interface CartTotals {
  subtotal: number
  total: number
  tax_total: number
  discount_total: number
  shipping_total: number
  gift_card_total: number
  raw_discount_total: number
}

export interface CartResponse {
  id: string
  tenant_id: string
  customer_id?: string
  session_id?: string
  email?: string
  items: CartLineItem[]
  totals: CartTotals
  region: any
  created_at: string
  updated_at: string
  last_activity_at: string
  is_abandoned: boolean
  metadata?: Record<string, any>
}

export interface CartLineItem {
  id: string
  cart_id: string
  tenant_id: string
  title: string
  description?: string
  thumbnail?: string
  product_id: string
  variant_id?: string
  quantity: number
  unit_price: number
  total: number
  original_total: number
  metadata?: Record<string, any>
}

// Validation Middleware Helper
export function validateCartRequest<T>(schema: z.ZodSchema<T>) {
  return (req: any, res: any, next: any) => {
    try {
      const validated = schema.parse(req.body)
      req.validatedBody = validated
      next()
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({
          error: 'Validation failed',
          message: 'Invalid request data',
          details: error.errors.map(err => ({
            field: err.path.join('.'),
            message: err.message,
            code: err.code
          })),
          tenant_id: req.headers['x-tenant-id']
        })
      }
      return res.status(500).json({
        error: 'Internal server error',
        message: 'Validation processing failed',
        tenant_id: req.headers['x-tenant-id']
      })
    }
  }
}

// Query Parameters Validation Middleware
export function validateCartQueryParams() {
  return (req: any, res: any, next: any) => {
    try {
      const validated = CartQueryParamsSchema.parse(req.query)
      req.validatedQuery = validated
      next()
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({
          error: 'Invalid query parameters',
          details: error.errors,
          tenant_id: req.headers['x-tenant-id']
        })
      }
      next()
    }
  }
}

// Cart Security Validation
export interface CartSecurityContext {
  tenant_id: string
  customer_id?: string
  session_id?: string
  is_authenticated: boolean
  can_access_cart: boolean
}

export function validateCartAccess(cartId: string, context: CartSecurityContext): boolean {
  // Implement cart access validation logic
  // - Authenticated users can only access their own carts
  // - Guest users can only access carts with their session_id
  // - Super admins can access any cart within their tenant
  return true // Placeholder - implement actual logic
}