from odoo import models


class EngineeringChange(models.Model):
    _name = 'engineering.change'
    _inherit = ['engineering.change', 'jacon.office.mixin']
