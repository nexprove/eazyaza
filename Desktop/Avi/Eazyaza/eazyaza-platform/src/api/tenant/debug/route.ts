import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

/**
 * Simple debug endpoint without dependencies - Non-conflicting path
 * GET /tenant/debug
 */
export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  try {
    const debug = {
      endpoint: "/tenant/debug",
      timestamp: new Date().toISOString(),
      headers: {
        'x-tenant-id': req.headers['x-tenant-id'],
        'user-agent': req.headers['user-agent']?.substring(0, 50),
        'cookie': req.headers.cookie ? 'Present' : 'Missing'
      },
      status: "✅ Working - Fixed routes loading!",
      message: "This route is working without conflicts"
    }

    return res.json({
      debug,
      success: true
    })

  } catch (error) {
    console.error("Debug error:", error)
    return res.status(500).json({
      error: error.message,
      stack: error.stack,
      success: false
    })
  }
}