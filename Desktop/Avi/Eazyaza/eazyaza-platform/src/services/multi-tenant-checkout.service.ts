import {
  CartDTO,
  CreatePaymentSessionDTO,
  PaymentSessionDTO,
  OrderDTO,
  FindConfig
} from "@medusajs/framework/types"
import { MedusaError } from "@medusajs/framework/utils"

export interface TenantCheckoutConfig {
  tenantId: string
  paymentProviders?: string[]
  taxSettings?: {
    enableTax: boolean
    taxProvider?: string
    taxRegions?: string[]
  }
  shippingSettings?: {
    restrictedCountries?: string[]
    defaultShippingProfile?: string
  }
  branding?: {
    companyName: string
    logoUrl?: string
    primaryColor?: string
  }
  currency?: string
  maxOrderAmount?: number
  minOrderAmount?: number
}

export interface TenantCheckoutContext {
  tenantId: string
  config: TenantCheckoutConfig
  cartId: string
  customerId?: string
}

/**
 * Multi-Tenant Checkout Adapter Service
 * Extends Medusa's checkout workflows with tenant context and validation
 */
export class MultiTenantCheckoutService {

  constructor(
    private readonly container_: any
  ) {}

  /**
   * Get tenant context from the request scope
   */
  private getTenantContext(): { tenantId: string | null; isSuperAdmin: boolean } {
    try {
      const tenantId = this.container_.resolve("tenantId", { allowUnregistered: true })
      const isSuperAdmin = this.container_.resolve("isSuperAdmin", { allowUnregistered: true })

      return {
        tenantId: tenantId || null,
        isSuperAdmin: isSuperAdmin || false
      }
    } catch {
      return { tenantId: null, isSuperAdmin: false }
    }
  }

  /**
   * Get tenant checkout configuration
   */
  async getTenantCheckoutConfig(tenantId: string): Promise<TenantCheckoutConfig> {
    // In a real implementation, this would fetch from a database
    // For now, return default configuration based on tenant
    const defaultConfig: TenantCheckoutConfig = {
      tenantId,
      paymentProviders: ["stripe", "manual"],
      taxSettings: {
        enableTax: true,
        taxProvider: "system",
        taxRegions: ["us", "eu"]
      },
      shippingSettings: {
        restrictedCountries: [],
        defaultShippingProfile: "default"
      },
      branding: {
        companyName: `Tenant ${tenantId}`,
        primaryColor: "#000000"
      },
      currency: "usd",
      maxOrderAmount: 1000000, // $10,000
      minOrderAmount: 100 // $1
    }

    // TODO: Implement actual config fetching from tenant settings
    return defaultConfig
  }

  /**
   * Validate cart for tenant checkout
   */
  async validateTenantCart(cartId: string, tenantId: string): Promise<CartDTO> {
    const cartService = this.container_.resolve("multiTenantCartService")

    const cart = await cartService.retrieve(cartId, { tenantId })

    if (!cart) {
      throw new MedusaError(
        MedusaError.Types.NOT_FOUND,
        `Cart ${cartId} not found for tenant ${tenantId}`
      )
    }

    if (cart.tenant_id !== tenantId) {
      throw new MedusaError(
        MedusaError.Types.UNAUTHORIZED,
        `Cart does not belong to tenant ${tenantId}`
      )
    }

    // Validate cart has items
    if (!cart.items || cart.items.length === 0) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Cart is empty"
      )
    }

    // Get tenant config and validate order limits
    const config = await this.getTenantCheckoutConfig(tenantId)

    if (cart.total && config.maxOrderAmount && cart.total > config.maxOrderAmount) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `Order amount exceeds maximum limit of $${config.maxOrderAmount / 100}`
      )
    }

    if (cart.total && config.minOrderAmount && cart.total < config.minOrderAmount) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `Order amount is below minimum limit of $${config.minOrderAmount / 100}`
      )
    }

    return cart
  }

  /**
   * Initialize payment session with tenant validation
   */
  async initializePaymentSession(
    cartId: string,
    data: CreatePaymentSessionDTO
  ): Promise<PaymentSessionDTO> {
    const { tenantId } = this.getTenantContext()

    if (!tenantId) {
      throw new MedusaError(
        MedusaError.Types.UNAUTHORIZED,
        "Tenant context required for payment processing"
      )
    }

    // Validate cart belongs to tenant
    const cart = await this.validateTenantCart(cartId, tenantId)

    // Get tenant checkout config
    const config = await this.getTenantCheckoutConfig(tenantId)

    // Validate payment provider is allowed for tenant
    if (config.paymentProviders && !config.paymentProviders.includes(data.provider_id)) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `Payment provider ${data.provider_id} not allowed for tenant ${tenantId}`
      )
    }

    // Add tenant metadata to payment session
    const enhancedData = {
      ...data,
      context: {
        ...data.context,
        tenant_id: tenantId,
        tenant_branding: config.branding
      }
    }

    const paymentService = this.container_.resolve("paymentModuleService")

    try {
      const paymentSession = await paymentService.createPaymentSession(cart.id, enhancedData)

      return paymentSession
    } catch (error) {
      throw new MedusaError(
        MedusaError.Types.PAYMENT_AUTHORIZATION_ERROR,
        `Failed to initialize payment session: ${error.message}`
      )
    }
  }

  /**
   * Calculate tenant-specific taxes
   */
  async calculateTenantTaxes(cartId: string): Promise<{ tax_total: number; tax_lines: any[] }> {
    const { tenantId } = this.getTenantContext()

    if (!tenantId) {
      throw new MedusaError(
        MedusaError.Types.UNAUTHORIZED,
        "Tenant context required for tax calculation"
      )
    }

    const cart = await this.validateTenantCart(cartId, tenantId)
    const config = await this.getTenantCheckoutConfig(tenantId)

    // If tax is disabled for tenant, return zero
    if (!config.taxSettings?.enableTax) {
      return { tax_total: 0, tax_lines: [] }
    }

    const taxService = this.container_.resolve("taxModuleService")

    try {
      // Get shipping address for tax calculation
      const shippingAddress = cart.shipping_address

      if (!shippingAddress) {
        throw new MedusaError(
          MedusaError.Types.INVALID_DATA,
          "Shipping address required for tax calculation"
        )
      }

      // Check if shipping country is in tenant's tax regions
      const taxRegions = config.taxSettings?.taxRegions || []
      const countryCode = shippingAddress.country_code?.toLowerCase()

      if (taxRegions.length > 0 && countryCode && !taxRegions.includes(countryCode)) {
        return { tax_total: 0, tax_lines: [] }
      }

      // Calculate taxes using Medusa's tax service
      const taxCalculation = await taxService.calculateTaxes(
        cart.items?.map(item => ({
          id: item.id,
          quantity: item.quantity,
          unit_price: item.unit_price,
          product_id: item.product_id,
          variant_id: item.variant_id
        })) || [],
        {
          shipping_address: shippingAddress,
          customer_groups: [],
          region_id: cart.region_id
        },
        {
          tenant_id: tenantId
        }
      )

      return {
        tax_total: taxCalculation.total,
        tax_lines: taxCalculation.tax_lines
      }
    } catch (error) {
      console.error("Tax calculation error:", error)
      // Default to no tax on error
      return { tax_total: 0, tax_lines: [] }
    }
  }

  /**
   * Get tenant-specific shipping options
   */
  async getTenantShippingOptions(cartId: string): Promise<any[]> {
    const { tenantId } = this.getTenantContext()

    if (!tenantId) {
      throw new MedusaError(
        MedusaError.Types.UNAUTHORIZED,
        "Tenant context required for shipping options"
      )
    }

    const cart = await this.validateTenantCart(cartId, tenantId)
    const config = await this.getTenantCheckoutConfig(tenantId)

    const shippingService = this.container_.resolve("fulfillmentModuleService")

    try {
      // Get all available shipping options
      let shippingOptions = await shippingService.listShippingOptions({
        cart_id: cartId,
        is_return: false
      })

      // Filter based on tenant restrictions
      if (config.shippingSettings?.restrictedCountries?.length && config.shippingSettings.restrictedCountries.length > 0) {
        const shippingAddress = cart.shipping_address
        const countryCode = shippingAddress?.country_code?.toLowerCase()

        if (countryCode && config.shippingSettings.restrictedCountries.includes(countryCode)) {
          shippingOptions = shippingOptions.filter(option =>
            option.data?.allowed_countries?.includes(countryCode)
          )
        }
      }

      // Add tenant metadata
      return shippingOptions.map(option => ({
        ...option,
        tenant_id: tenantId,
        tenant_restrictions: config.shippingSettings
      }))
    } catch (error) {
      console.error("Shipping options error:", error)
      return []
    }
  }

  /**
   * Complete tenant checkout and create order
   */
  async completeTenantCheckout(cartId: string): Promise<OrderDTO> {
    const { tenantId } = this.getTenantContext()

    if (!tenantId) {
      throw new MedusaError(
        MedusaError.Types.UNAUTHORIZED,
        "Tenant context required for checkout completion"
      )
    }

    // Validate cart one final time
    const cart = await this.validateTenantCart(cartId, tenantId)

    // Ensure payment is completed
    const cartWithPayment = cart as any
    if (!cartWithPayment.payment_collection || cartWithPayment.payment_collection.status !== "authorized") {
      throw new MedusaError(
        MedusaError.Types.PAYMENT_AUTHORIZATION_ERROR,
        "Payment must be authorized before completing checkout"
      )
    }

    const config = await this.getTenantCheckoutConfig(tenantId)

    try {
      const cartService = this.container_.resolve("cartModuleService")

      // Complete the cart to create an order
      const result = await cartService.complete(cartId, {
        tenant_id: tenantId,
        tenant_config: config
      })

      if (result.type !== "order") {
        throw new MedusaError(
          MedusaError.Types.UNEXPECTED_STATE,
          "Failed to create order from cart"
        )
      }

      const order = result.order

      // Track checkout analytics for tenant
      await this.trackCheckoutAnalytics(tenantId, order)

      return order
    } catch (error) {
      throw new MedusaError(
        MedusaError.Types.UNEXPECTED_STATE,
        `Failed to complete checkout: ${error.message}`
      )
    }
  }

  /**
   * Track checkout analytics per tenant
   */
  private async trackCheckoutAnalytics(tenantId: string, order: OrderDTO): Promise<void> {
    try {
      // In a real implementation, this would track analytics
      // For now, just log the event
      console.log(`Checkout completed for tenant ${tenantId}:`, {
        order_id: order.id,
        total: order.total,
        currency: order.currency_code,
        items_count: order.items?.length || 0,
        timestamp: new Date().toISOString()
      })

      // TODO: Implement actual analytics tracking
      // - Store in analytics database
      // - Send to external analytics service
      // - Update tenant metrics
    } catch (error) {
      console.error("Analytics tracking error:", error)
      // Don't fail checkout if analytics fail
    }
  }

  /**
   * Handle failed payment gracefully
   */
  async handlePaymentFailure(
    cartId: string,
    paymentSessionId: string,
    error: any
  ): Promise<{ retry_url: string; error_message: string }> {
    const { tenantId } = this.getTenantContext()

    if (!tenantId) {
      throw new MedusaError(
        MedusaError.Types.UNAUTHORIZED,
        "Tenant context required"
      )
    }

    try {
      // Log the failure for tenant analytics
      console.log(`Payment failed for tenant ${tenantId}:`, {
        cart_id: cartId,
        payment_session_id: paymentSessionId,
        error: error.message,
        timestamp: new Date().toISOString()
      })

      // Get tenant config for custom error handling
      const config = await this.getTenantCheckoutConfig(tenantId)

      // Return appropriate error message and retry URL
      return {
        retry_url: `/checkout?cart_id=${cartId}&retry=true`,
        error_message: error.type === "payment_authorization_error"
          ? "Payment authorization failed. Please check your payment details and try again."
          : "An error occurred during checkout. Please try again."
      }
    } catch (err) {
      console.error("Error handling payment failure:", err)
      return {
        retry_url: `/checkout?cart_id=${cartId}`,
        error_message: "An unexpected error occurred. Please try again."
      }
    }
  }

  /**
   * Get checkout summary with tenant branding
   */
  async getCheckoutSummary(cartId: string): Promise<{
    cart: CartDTO
    config: TenantCheckoutConfig
    tax_calculation: any
    shipping_options: any[]
    payment_methods: string[]
  }> {
    const { tenantId } = this.getTenantContext()

    if (!tenantId) {
      throw new MedusaError(
        MedusaError.Types.UNAUTHORIZED,
        "Tenant context required"
      )
    }

    const cart = await this.validateTenantCart(cartId, tenantId)
    const config = await this.getTenantCheckoutConfig(tenantId)

    const [taxCalculation, shippingOptions] = await Promise.all([
      this.calculateTenantTaxes(cartId),
      this.getTenantShippingOptions(cartId)
    ])

    return {
      cart,
      config,
      tax_calculation: taxCalculation,
      shipping_options: shippingOptions,
      payment_methods: config.paymentProviders || []
    }
  }
}