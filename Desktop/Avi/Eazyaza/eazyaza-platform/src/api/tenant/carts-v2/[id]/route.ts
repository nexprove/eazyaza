"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.POST = exports.GET = exports.DELETE = void 0;
const core_flows_1 = require("@medusajs/core-flows");
const utils_1 = require("@medusajs/framework/utils");
const helpers_1 = require("../helpers");

const GET = async (req, res) => {
    const tenantId = req.headers['x-tenant-id'] as string;

    if (!tenantId) {
        return res.status(400).json({
            error: 'Bad Request',
            message: 'Tenant ID is required in x-tenant-id header'
        });
    }

    const cart = await (0, helpers_1.refetchCart)(req.params.id, req.scope, req.queryConfig.fields);

    if (!cart) {
        return res.status(404).json({
            error: 'Not Found',
            message: 'Cart not found'
        });
    }

    res.json({ cart });
};

const POST = async (req, res) => {
    const tenantId = req.headers['x-tenant-id'] as string;

    if (!tenantId) {
        return res.status(400).json({
            error: 'Bad Request',
            message: 'Tenant ID is required in x-tenant-id header'
        });
    }

    const we = req.scope.resolve(utils_1.Modules.WORKFLOW_ENGINE);
    await we.run(core_flows_1.updateCartWorkflowId, {
        input: {
            ...req.validatedBody,
            id: req.params.id,
            additional_data: req.validatedBody.additional_data,
        },
        context: {
            tenant_id: tenantId
        },
        transactionId: "cart-update-" + req.params.id,
    });

    const cart = await (0, helpers_1.refetchCart)(req.params.id, req.scope, req.queryConfig.fields);
    res.status(200).json({ cart });
};

const DELETE = async (req, res) => {
    const tenantId = req.headers['x-tenant-id'] as string;

    if (!tenantId) {
        return res.status(400).json({
            error: 'Bad Request',
            message: 'Tenant ID is required in x-tenant-id header'
        });
    }

    const we = req.scope.resolve(utils_1.Modules.WORKFLOW_ENGINE);

    try {
        await we.run(core_flows_1.deleteCartWorkflowId, {
            input: {
                id: req.params.id,
            },
            context: {
                tenant_id: tenantId
            },
            transactionId: "cart-delete-" + req.params.id,
        });

        res.status(200).json({
            success: true,
            message: 'Cart deleted successfully'
        });
    } catch (error) {
        console.error("Cart deletion error:", error);
        res.status(500).json({
            error: 'Internal Server Error',
            message: 'Failed to delete cart'
        });
    }
};

exports.GET = GET;
exports.POST = POST;
exports.DELETE = DELETE;
//# sourceMappingURL=route.js.map