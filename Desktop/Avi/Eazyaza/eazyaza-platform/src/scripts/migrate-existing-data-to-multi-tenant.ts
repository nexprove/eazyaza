import { MedusaContainer } from "@medusajs/framework/types"
import { connectToDatabase } from "../lib/tenant"

export default async function migrateExistingDataToMultiTenant(container: MedusaContainer) {
  console.log("🚀 Starting multi-tenant data migration...")

  const db = await connectToDatabase()

  try {
    // Step 1: Check if we already have tenants with data
    const existingTenantsWithData = await db.query(`
      SELECT t.id, t.name, t.subdomain
      FROM tenants t
      JOIN store s ON s.tenant_id = t.id
      LIMIT 1
    `)

    let defaultTenantId: string

    if (existingTenantsWithData.rows.length > 0) {
      // Use existing tenant that already has a store
      defaultTenantId = existingTenantsWithData.rows[0].id
      console.log(`✅ Found existing tenant with store: ${existingTenantsWithData.rows[0].name} (${defaultTenantId})`)
    } else {
      // Step 2: Create a default tenant if none exists with data
      console.log("📝 Creating default tenant for existing data...")

      const defaultTenantResult = await db.query(`
        INSERT INTO tenants (
          subdomain, name, description, status, default_currency,
          supported_regions, created_at, updated_at
        ) VALUES (
          'default-store',
          'Default Store',
          'Migrated from single-tenant setup',
          'active',
          'USD',
          ARRAY['us'],
          NOW(),
          NOW()
        )
        ON CONFLICT (subdomain) DO UPDATE SET
          name = EXCLUDED.name,
          updated_at = NOW()
        RETURNING id
      `)

      defaultTenantId = defaultTenantResult.rows[0].id
      console.log(`✅ Created/updated default tenant: ${defaultTenantId}`)

      // Step 3: Update store table to reference default tenant if not already set
      await db.query(`
        UPDATE store
        SET tenant_id = $1, updated_at = NOW()
        WHERE tenant_id IS NULL
      `, [defaultTenantId])

      console.log("✅ Updated store table with default tenant")
    }

    // Step 4: Migrate existing data to default tenant
    console.log("🔄 Migrating existing data to default tenant...")

    // Products and related entities
    const productUpdateResult = await db.query(`
      UPDATE product
      SET tenant_id = $1
      WHERE tenant_id IS NULL
    `, [defaultTenantId])
    console.log(`✅ Updated ${productUpdateResult.rowCount} products`)

    const productVariantUpdateResult = await db.query(`
      UPDATE product_variant
      SET tenant_id = $1
      WHERE tenant_id IS NULL
    `, [defaultTenantId])
    console.log(`✅ Updated ${productVariantUpdateResult.rowCount} product variants`)

    const productCollectionUpdateResult = await db.query(`
      UPDATE product_collection
      SET tenant_id = $1
      WHERE tenant_id IS NULL
    `, [defaultTenantId])
    console.log(`✅ Updated ${productCollectionUpdateResult.rowCount} product collections`)

    // Customers
    const customerUpdateResult = await db.query(`
      UPDATE customer
      SET tenant_id = $1
      WHERE tenant_id IS NULL
    `, [defaultTenantId])
    console.log(`✅ Updated ${customerUpdateResult.rowCount} customers`)

    // Orders
    const orderUpdateResult = await db.query(`
      UPDATE "order"
      SET tenant_id = $1
      WHERE tenant_id IS NULL
    `, [defaultTenantId])
    console.log(`✅ Updated ${orderUpdateResult.rowCount} orders`)

    // Carts
    const cartUpdateResult = await db.query(`
      UPDATE cart
      SET tenant_id = $1
      WHERE tenant_id IS NULL
    `, [defaultTenantId])
    console.log(`✅ Updated ${cartUpdateResult.rowCount} carts`)

    // Inventory
    const inventoryItemUpdateResult = await db.query(`
      UPDATE inventory_item
      SET tenant_id = $1
      WHERE tenant_id IS NULL
    `, [defaultTenantId])
    console.log(`✅ Updated ${inventoryItemUpdateResult.rowCount} inventory items`)

    const inventoryLevelUpdateResult = await db.query(`
      UPDATE inventory_level
      SET tenant_id = $1
      WHERE tenant_id IS NULL
    `, [defaultTenantId])
    console.log(`✅ Updated ${inventoryLevelUpdateResult.rowCount} inventory levels`)

    // Payments
    const paymentCollectionUpdateResult = await db.query(`
      UPDATE payment_collection
      SET tenant_id = $1
      WHERE tenant_id IS NULL
    `, [defaultTenantId])
    console.log(`✅ Updated ${paymentCollectionUpdateResult.rowCount} payment collections`)

    const paymentUpdateResult = await db.query(`
      UPDATE payment
      SET tenant_id = $1
      WHERE tenant_id IS NULL
    `, [defaultTenantId])
    console.log(`✅ Updated ${paymentUpdateResult.rowCount} payments`)

    // Other entities
    const entities = [
      'refund', 'fulfillment', 'promotion', 'price_list', 'sales_channel'
    ]

    for (const entity of entities) {
      const result = await db.query(`
        UPDATE ${entity}
        SET tenant_id = $1
        WHERE tenant_id IS NULL
      `, [defaultTenantId])
      console.log(`✅ Updated ${result.rowCount} ${entity} records`)
    }

    // Step 5: Create admin user relationship if needed
    console.log("👤 Setting up admin user relationships...")

    const adminUsers = await db.query(`
      SELECT id, email FROM "user" WHERE deleted_at IS NULL
    `)

    for (const user of adminUsers.rows) {
      await db.query(`
        INSERT INTO tenant_users (tenant_id, user_id, role, created_at, updated_at)
        VALUES ($1, $2, 'owner', NOW(), NOW())
        ON CONFLICT (tenant_id, user_id) DO NOTHING
      `, [defaultTenantId, user.id])
    }

    console.log(`✅ Created tenant-user relationships for ${adminUsers.rows.length} admin users`)

    // Step 6: Verify data integrity
    console.log("🔍 Verifying data integrity...")

    const verificationQueries = [
      { name: 'products', query: 'SELECT COUNT(*) as count FROM product WHERE tenant_id IS NULL' },
      { name: 'customers', query: 'SELECT COUNT(*) as count FROM customer WHERE tenant_id IS NULL' },
      { name: 'orders', query: 'SELECT COUNT(*) as count FROM "order" WHERE tenant_id IS NULL' },
      { name: 'carts', query: 'SELECT COUNT(*) as count FROM cart WHERE tenant_id IS NULL' }
    ]

    let allPassed = true
    for (const verification of verificationQueries) {
      const result = await db.query(verification.query)
      const count = parseInt(result.rows[0].count)
      if (count > 0) {
        console.log(`⚠️  WARNING: ${count} ${verification.name} still have NULL tenant_id`)
        allPassed = false
      } else {
        console.log(`✅ All ${verification.name} have tenant_id assigned`)
      }
    }

    if (allPassed) {
      console.log("🎉 Multi-tenant data migration completed successfully!")
      console.log(`📊 All existing data has been assigned to tenant: ${defaultTenantId}`)
    } else {
      console.log("⚠️  Migration completed with warnings. Please review the data.")
    }

    // Step 7: Display migration summary
    const summary = await db.query(`
      SELECT
        t.name as tenant_name,
        t.subdomain,
        COUNT(DISTINCT p.id) as products,
        COUNT(DISTINCT c.id) as customers,
        COUNT(DISTINCT o.id) as orders,
        COUNT(DISTINCT cart.id) as carts
      FROM tenants t
      LEFT JOIN product p ON p.tenant_id = t.id
      LEFT JOIN customer c ON c.tenant_id = t.id
      LEFT JOIN "order" o ON o.tenant_id = t.id
      LEFT JOIN cart ON cart.tenant_id = t.id
      WHERE t.id = $1
      GROUP BY t.id, t.name, t.subdomain
    `, [defaultTenantId])

    console.log("\n📈 MIGRATION SUMMARY:")
    console.log("==================")
    for (const row of summary.rows) {
      console.log(`Tenant: ${row.tenant_name} (${row.subdomain})`)
      console.log(`  - Products: ${row.products}`)
      console.log(`  - Customers: ${row.customers}`)
      console.log(`  - Orders: ${row.orders}`)
      console.log(`  - Carts: ${row.carts}`)
    }

  } catch (error) {
    console.error("❌ Error during multi-tenant migration:", error)
    throw error
  } finally {
    await db.end()
  }
}