from odoo.tests import TransactionCase, tagged


@tagged('post_install', '-at_install', 'jacon_office')
class TestEngineeringChangeDocuments(TransactionCase):

    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        cls.Document = cls.env['jacon.office.document']
        values = {
            'title': 'Documents', 'description': '<p>x</p>',
            # Not the test env's own user (inactive OdooBot): the default Implement Team would drop it.
            'engineer_id': cls.env.ref('base.user_admin').id,
        }
        cls.change = cls.env['engineering.change'].create(dict(values))
        cls.other_change = cls.env['engineering.change'].create(dict(values))
        # The Request No is given on Submit; the tests need only its value.
        cls.change.name = 'EC-26-001'
        cls.other_change.name = 'EC-26-002'

    def test_the_new_document_dialog_starts_from_the_request_no(self):
        action = self.change.action_new_office_document()
        self.assertEqual(action['res_model'], 'jacon.office.document.create.wizard')
        wizard = self.env['jacon.office.document.create.wizard'].with_context(**action['context']).create({})
        self.assertEqual(wizard.name, 'EC-26-001-Specification')
        wizard.action_create()
        self.assertEqual(self.change.office_document_count, 1)
        self.assertEqual(self.change.office_document_ids.name, 'EC-26-001-Specification')

    def test_a_request_only_counts_its_own_documents(self):
        self.Document.create({'name': 'A', 'kind': 'docx', 'res_model': 'engineering.change', 'res_id': self.change.id})
        self.Document.create({
            'name': 'B', 'kind': 'xlsx', 'res_model': 'engineering.change', 'res_id': self.other_change.id})
        self.assertEqual(self.change.office_document_ids.mapped('name'), ['A'])
        self.assertEqual(self.change.office_document_count, 1)

    def test_archived_documents_are_not_listed_or_counted(self):
        doc = self.Document.create({
            'name': 'A', 'kind': 'docx', 'res_model': 'engineering.change', 'res_id': self.change.id})
        doc.active = False
        self.assertFalse(self.change.office_document_ids)
        self.assertEqual(self.change.office_document_count, 0)

    def test_deleting_a_request_deletes_its_documents(self):
        doc = self.Document.create({
            'name': 'A', 'kind': 'docx', 'res_model': 'engineering.change', 'res_id': self.change.id})
        attachment = doc.attachment_id
        self.change.with_context(ec_delete_password_confirmed=True).unlink()
        self.assertFalse(doc.exists())
        self.assertFalse(attachment.exists())

    def test_the_form_has_a_documents_tab_once_the_request_has_its_number(self):
        view = self.env.ref('jacon_office_engineering_change.view_engineering_change_form_office_documents')
        self.assertIn('name="office_documents"', view.arch)
        self.assertIn("name == 'New'", view.arch)
        combined = self.env['engineering.change'].get_view(self.env.ref('engineering_change.view_engineering_change_form').id)
        self.assertIn('office_documents', combined['arch'])
