from lxml import etree

from odoo.tests import TransactionCase, tagged


@tagged('post_install', '-at_install')
class TestApplicantComment(TransactionCase):

    def test_comment_is_saved_on_applicant(self):
        applicant = self.env['hr.applicant'].create({
            'partner_name': 'Applicant Comment Test',
            'additional_comment': 'Follow up with the applicant next week.',
        })

        self.assertEqual(
            applicant.additional_comment,
            'Follow up with the applicant next week.',
        )

    def test_comment_tab_follows_skills_tab(self):
        view = self.env['hr.applicant'].get_view(
            view_id=self.env.ref('hr_recruitment.hr_applicant_view_form').id,
            view_type='form',
        )
        root = etree.fromstring(view['arch'].encode())
        page_titles = [
            page.get('string')
            for page in root.xpath('//notebook/page')
        ]

        self.assertEqual(
            page_titles.index('Comment'),
            page_titles.index('Skills') + 1,
        )
