from odoo import fields, models


class HrApplicant(models.Model):
    _inherit = 'hr.applicant'

    additional_comment = fields.Text(string='Comment')
