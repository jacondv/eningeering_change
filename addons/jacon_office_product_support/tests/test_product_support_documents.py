from odoo.tests import TransactionCase, tagged


@tagged('post_install', '-at_install', 'jacon_office')
class TestProductSupportDocuments(TransactionCase):

    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        cls.Document = cls.env['jacon.office.document']
        job = cls.env['project.project'].create({'name': 'Job 1'})
        values = {'title': 'Documents', 'job_id': job.id, 'description': '<p>x</p>'}
        cls.request = cls.env['product.support.request'].create(dict(values))
        cls.other_request = cls.env['product.support.request'].create(dict(values))

    def test_the_new_document_dialog_starts_from_the_request_no(self):
        action = self.request.action_new_office_document()
        self.assertEqual(action['res_model'], 'jacon.office.document.create.wizard')
        wizard = self.env['jacon.office.document.create.wizard'].with_context(**action['context']).create({})
        self.assertEqual(wizard.name, '%s-Specification' % self.request.name)
        wizard.action_create()
        self.assertEqual(self.request.office_document_count, 1)
        self.assertEqual(self.request.office_document_ids.name, '%s-Specification' % self.request.name)

    def test_a_request_only_counts_its_own_documents(self):
        self.Document.create({
            'name': 'A', 'kind': 'docx', 'res_model': 'product.support.request', 'res_id': self.request.id})
        self.Document.create({
            'name': 'B', 'kind': 'xlsx', 'res_model': 'product.support.request', 'res_id': self.other_request.id})
        self.assertEqual(self.request.office_document_ids.mapped('name'), ['A'])
        self.assertEqual(self.request.office_document_count, 1)

    def test_archived_documents_are_not_listed_or_counted(self):
        doc = self.Document.create({
            'name': 'A', 'kind': 'docx', 'res_model': 'product.support.request', 'res_id': self.request.id})
        doc.active = False
        self.assertFalse(self.request.office_document_ids)
        self.assertEqual(self.request.office_document_count, 0)

    def test_deleting_a_request_deletes_its_documents(self):
        doc = self.Document.create({
            'name': 'A', 'kind': 'docx', 'res_model': 'product.support.request', 'res_id': self.request.id})
        attachment = doc.attachment_id
        self.request.with_context(delete_password_confirmed=True, project_delete_password_confirmed=True).unlink()
        self.assertFalse(doc.exists())
        self.assertFalse(attachment.exists())

    def test_the_form_has_a_documents_tab(self):
        combined = self.env['product.support.request'].get_view(
            self.env.ref('jacon_product_support.view_product_support_request_form').id)
        self.assertIn('office_documents', combined['arch'])
