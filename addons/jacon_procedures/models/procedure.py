from odoo import api, fields, models
from odoo.exceptions import ValidationError


class Procedure(models.Model):
    _name = 'jacon.procedure'
    _description = 'Procedure'
    _inherit = ['mail.thread', 'mail.activity.mixin', 'jacon.office.mixin']
    _order = 'name'

    name = fields.Char(required=True, tracking=True)
    code = fields.Char(required=True, readonly=True, copy=False, default='New', index=True)
    procedure_type_id = fields.Many2one(
        'jacon.procedure.type', string='Type', required=False,
        default=lambda self: self._default_procedure_type(),
        ondelete='restrict', tracking=True,
    )
    owner_id = fields.Many2one(
        'res.users', string='Owner', required=True, default=lambda self: self.env.user,
        tracking=True,
    )
    effective_date = fields.Date(tracking=True)
    state = fields.Selection([
        ('draft', 'Draft'),
        ('effective', 'Effective'),
        ('obsolete', 'Obsolete'),
    ], required=True, default='draft', tracking=True, index=True)
    description = fields.Text()
    active = fields.Boolean(default=True)

    _code_unique = models.Constraint('unique(code)', 'This Procedure code already exists.')

    @api.model
    def _default_procedure_type(self):
        procedure_type = self.env.ref('jacon_procedures.procedure_type_sop', raise_if_not_found=False)
        return procedure_type.id if procedure_type else False

    @api.constrains('procedure_type_id')
    def _check_procedure_type(self):
        if any(not procedure.procedure_type_id for procedure in self):
            raise ValidationError(self.env._("A Procedure Type is required."))

    @api.model_create_multi
    def create(self, vals_list):
        for vals in vals_list:
            if vals.get('code', 'New') == 'New':
                vals['code'] = self.env['ir.sequence'].next_by_code('jacon.procedure')
        return super().create(vals_list)

    def _office_is_locked(self):
        self.ensure_one()
        return self.state == 'obsolete'
