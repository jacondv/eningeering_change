from odoo import fields, models


class ProcedureType(models.Model):
    _name = 'jacon.procedure.type'
    _description = 'Procedure Type'
    _order = 'sequence, name'

    name = fields.Char(required=True)
    sequence = fields.Integer(default=10)
    active = fields.Boolean(default=True)

    _unique_name = models.UniqueIndex('(lower(name))', "A Procedure Type with this name already exists.")
