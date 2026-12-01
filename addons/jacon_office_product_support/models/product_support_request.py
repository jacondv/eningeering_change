from odoo import models


class ProductSupportRequest(models.Model):
    _name = 'product.support.request'
    _inherit = ['product.support.request', 'jacon.office.mixin']
