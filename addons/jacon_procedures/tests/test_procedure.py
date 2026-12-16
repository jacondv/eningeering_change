from odoo.exceptions import UserError
from odoo.tests import TransactionCase, tagged


@tagged('post_install', '-at_install', 'jacon_procedures')
class TestProcedure(TransactionCase):

    def test_procedure_code_and_office_documents(self):
        procedure = self.env['jacon.procedure'].create({'name': 'Safety Check'})
        self.assertTrue(procedure.code.startswith('PROC/'))
        self.assertEqual(procedure.procedure_type_id.name, 'Standard Operating Procedure')

        document = self.env['jacon.office.document'].create({
            'name': 'Safety Check',
            'kind': 'docx',
            'res_model': procedure._name,
            'res_id': procedure.id,
        })
        self.assertEqual(procedure.office_document_ids, document)

    def test_procedure_type_can_be_managed_and_assigned(self):
        procedure_type = self.env['jacon.procedure.type'].create({'name': 'Checklist'})
        procedure = self.env['jacon.procedure'].create({
            'name': 'Maintenance Checklist',
            'procedure_type_id': procedure_type.id,
        })
        self.assertEqual(procedure.procedure_type_id, procedure_type)

    def test_obsolete_procedure_locks_its_office_documents(self):
        procedure = self.env['jacon.procedure'].create({
            'name': 'Retired Procedure',
            'state': 'obsolete',
        })
        with self.assertRaises(UserError):
            self.env['jacon.office.document'].create({
                'name': 'New Document',
                'kind': 'docx',
                'res_model': procedure._name,
                'res_id': procedure.id,
            })
