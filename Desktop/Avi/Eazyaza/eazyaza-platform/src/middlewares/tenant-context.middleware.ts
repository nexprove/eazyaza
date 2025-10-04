import { MedusaRequest, MedusaResponse, MedusaNextFunction } from "@medusajs/framework/http"
import { connectToDatabase } from "../lib/tenant"
import { AuthenticatedUser, TenantData, TenantResolver } from "../types/tenant"

// Extend the MedusaRequest interface to include tenant context
declare global {
  namespace Express {
    interface Request {
      tenant_id?: string
      tenant_role?: string
      is_super_admin?: boolean
      tenant_data?: TenantData
    }
  }
}

/**
 * Middleware to inject tenant context into requests
 * This is critical for multi-tenant data isolation
 */
export async function tenantContextMiddleware(
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction
) {
  try {
    // Skip tenant context for public API routes
    if (req.path.startsWith('/store/') && !req.path.startsWith('/admin/')) {
      return next()
    }

    // Get the logged-in user from Medusa's authentication
    const loggedInUser = req.scope.resolve("loggedInUser", { allowUnregistered: true }) as AuthenticatedUser | null

    if (!loggedInUser) {
      return next()
    }

    // Connect to database to get tenant relationships
    const db = await connectToDatabase()

    try {
      // Check if user is a super admin (can access all tenants)
      const userResult = await db.query(`
        SELECT is_super_admin FROM "user"
        WHERE id = $1 AND deleted_at IS NULL
      `, [loggedInUser.id])

      if (userResult.rows.length > 0 && userResult.rows[0].is_super_admin) {
        req.is_super_admin = true

        // Super admin can impersonate tenants via header
        const impersonateTenantId = req.headers["x-tenant-id"]
        if (impersonateTenantId && typeof impersonateTenantId === "string") {
          req.tenant_id = impersonateTenantId

          // Get tenant data for impersonation
          const tenantResult = await db.query(`
            SELECT * FROM tenants WHERE id = $1 AND status = 'active'
          `, [impersonateTenantId])

          if (tenantResult.rows.length > 0) {
            req.tenant_data = tenantResult.rows[0]
          }
        }
      } else {
        // Regular user - get their tenant relationships
        const tenantUserResult = await db.query(`
          SELECT tu.tenant_id, tu.role, t.*
          FROM tenant_users tu
          JOIN tenants t ON tu.tenant_id = t.id
          WHERE tu.user_id = $1 AND t.status = 'active' AND t.deleted_at IS NULL
          LIMIT 1
        `, [loggedInUser.id])

        if (tenantUserResult.rows.length > 0) {
          const tenantUser = tenantUserResult.rows[0]
          req.tenant_id = tenantUser.tenant_id
          req.tenant_role = tenantUser.role
          req.tenant_data = {
            id: tenantUser.id,
            name: tenantUser.name,
            subdomain: tenantUser.subdomain,
            status: tenantUser.status,
            default_currency: tenantUser.default_currency
          }
        } else {
          // User has no tenant access - this might be an error state
          console.warn(`User ${loggedInUser.id} has no tenant access`)
        }
      }

      // Add tenant context to request scope for services to use
      if (req.tenant_id) {
        req.scope.register("tenantId", { resolve: () => req.tenant_id })
        req.scope.register("tenantRole", { resolve: () => req.tenant_role })
        req.scope.register("isSuperAdmin", { resolve: () => req.is_super_admin || false })
        req.scope.register("tenantData", { resolve: () => req.tenant_data })
      }

    } finally {
      await db.end()
    }

    return next()

  } catch (error) {
    console.error("Error in tenant context middleware:", error)
    // Don't block request on middleware errors, but log them
    return next()
  }
}

/**
 * Middleware to enforce tenant access control
 * Use this for routes that require tenant context
 */
export function requireTenantAccess(
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction
) {
  // Super admin always has access
  if (req.is_super_admin) {
    return next()
  }

  // Check if user has tenant access
  if (!req.tenant_id) {
    return res.status(403).json({
      error: "Tenant access required",
      message: "You must be associated with a store to access this resource"
    })
  }

  return next()
}

/**
 * Middleware to add tenant filtering to database queries
 * This automatically filters data by tenant_id for regular users
 */
export function tenantFilterMiddleware(
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction
) {
  // Super admin sees all data unless impersonating
  if (req.is_super_admin && !req.tenant_id) {
    return next()
  }

  // Add tenant filtering to request context
  if (req.tenant_id) {
    // This will be used by services to automatically filter queries
    if (!req.filterableFields) {
      req.filterableFields = {}
    }
    req.filterableFields.tenant_id = req.tenant_id
  }

  return next()
}