import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

/**
 * Simple test endpoint to verify routes are loading
 * GET /simple-test
 */
export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  return res.json({
    message: "Simple test route working!",
    timestamp: new Date().toISOString(),
    success: true
  })
}