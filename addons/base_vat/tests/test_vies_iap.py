import logging

from contextlib import contextmanager
from unittest.mock import patch

from odoo.exceptions import UserError
from odoo.tools import hash_sign

from odoo.tests.common import HttpCase, tagged


@tagged('post_install', '-at_install')
class TestViesIAP(HttpCase):
    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        cls.env.company.country_id = cls.env.ref('base.fr')
        cls.env.company.vat_check_vies = True
        cls.INVALID_VAT = 'BE1234'
        cls.VALID_VAT = 'BE0477472701'
        cls.UNASSIGNED_VAT = 'BE0123456749'
        cls.PENDING_VAT = 'BE0299337149'
        cls.FAULT_VAT = 'BE0556684384'

    def setUp(self):
        super().setUp()
        self.partner = self.env['res.partner'].create({
            'name': 'GAGA',
        })
        self.enterContext(self.mock_check_vies_validity_iap())

    @contextmanager
    def mock_check_vies_validity_iap(self):
        def patched_check_vies_validity_iap(partner_record):
            if partner_record.vat == self.VALID_VAT:
                return 'valid'
            elif partner_record.vat == self.UNASSIGNED_VAT:
                return 'unassigned'
            elif partner_record.vat == self.PENDING_VAT:
                return 'pending'
            elif partner_record.vat == self.FAULT_VAT:
                return 'fault'

        with (
            patch.object(self.registry['res.partner'], '_check_vies_validity_iap', side_effect=patched_check_vies_validity_iap, autospec=True),
        ):
            yield

    def test_vies_iap_invalid_vat(self):
        # Don't even call IAP if the local check doesn't pass
        with self.assertRaisesRegex(UserError, 'does not seem to be valid'):
            self.partner.vat = self.INVALID_VAT

    def test_vies_iap_valid_vat(self):
        with (
            self.assertLogs('odoo.addons.base_vat.models.res_partner', logging.INFO) as log_catcher,
        ):
            self.partner.vat = self.VALID_VAT
            self.partner.flush_recordset()  # trigger computes
        self.assertTrue(self.partner.vies_valid)
        self.assertIn('VIES status updated to valid for partner', log_catcher.output[-1])
        self.assertIn('The Intra-Community validity has been updated to: valid.', self.partner.message_ids[0].body)

    def test_vies_iap_unassigned_vat(self):
        with (
            self.assertLogs('odoo.addons.base_vat.models.res_partner', logging.INFO) as log_catcher,
        ):
            self.partner.vat = self.UNASSIGNED_VAT
            self.partner.flush_recordset()  # trigger computes
        self.assertFalse(self.partner.vies_valid)
        self.assertIn('VIES status updated to unassigned for partner', log_catcher.output[-1])
        self.assertIn('The Intra-Community validity has been updated to: unassigned.', self.partner.message_ids[0].body)

    def test_vies_iap_pending_vat(self):
        """Check test_vies_iap_controller and test_vies_iap_cron"""
        with (
            self.assertLogs('odoo.addons.base_vat.models.res_partner', logging.INFO) as log_catcher,
        ):
            self.partner.vat = self.PENDING_VAT
            self.partner.flush_recordset()  # trigger computes
        self.assertFalse(self.partner.vies_valid)
        self.assertIn('VIES status updated to pending for partner', log_catcher.output[-1])
        self.assertIn('The VIES check is pending. The status will be updated soon.', self.partner.message_ids[0].body)

    def test_vies_iap_fault_vat(self):
        with (
            self.assertLogs('odoo.addons.base_vat.models.res_partner', logging.INFO) as log_catcher,
        ):
            self.partner.vat = self.FAULT_VAT
            self.partner.flush_recordset()  # trigger computes
        self.assertFalse(self.partner.vies_valid)
        self.assertIn('VIES status updated to fault for partner', log_catcher.output[-1])
        self.assertIn('The VIES check failed. Please check the Tax ID manually.', self.partner.message_ids[0].body)

    def test_vies_iap_controller(self):
        """
        If IAP doesn't have the lookup status yet, it returns pending and will retry later.
        Upon having a new lookup status, it will call the Odoo client db with the updated status
        """
        self.partner.vat = self.PENDING_VAT
        self.partner.flush_recordset()  # trigger computes
        self.assertFalse(self.partner.vies_valid)

        # At this point, the Odoo db is passively waiting for an update coming from IAP via the webhook
        # Let's simulate IAP calling back the db
        # First with an invalid webhook_token
        self.authenticate(None, None)
        webhook_token_incorrect = hash_sign(self.env, 'fakeee', 'randomm', expiration_hours=24)
        with (
            self.assertLogs('odoo.addons.base_vat.controllers.webhook', level="WARNING") as log_catcher,
        ):
            self.url_open(
                '/base_vat/1/webhook_update_vies',
                data={
                    'webhook_token': webhook_token_incorrect,
                    'status': 'valid',
                },
            )
        self.assertIn('VIES update failed: webhook_token does not match.', log_catcher.output[-1])
        self.assertFalse(self.partner.vies_valid)

        # Now with the valid webhook token
        webhook_token_correct = hash_sign(self.env, 'vies_check', self.PENDING_VAT, expiration_hours=24)
        self.url_open(
            '/base_vat/1/webhook_update_vies',
            data={
                'webhook_token': webhook_token_correct,
                'status': 'valid',
            },
        )
        self.assertTrue(self.partner.vies_valid)

    def test_vies_iap_cron(self):
        """
        Same as previous test, but for cases where the Odoo client db is unreachable (invalid
        webhook URL, firewall, localhost, ...). In those cases, a cron runs and calls IAP itself
        (pull updates from IAP instead of letting IAP push the updates).
        """
        self.partner.vat = self.PENDING_VAT
        self.partner.flush_recordset()  # trigger computes
        self.assertFalse(self.partner.vies_valid)

        def patched_check_vies_update_iap(partner_record, endpoint, client_identifier, client_token):
            return {self.PENDING_VAT: 'valid'}

        with patch.object(self.registry['res.partner'], '_check_vies_update_iap', side_effect=patched_check_vies_update_iap, autospec=True):
            self.env.ref('base_vat.vies_iap_check_update').method_direct_trigger()

        self.assertTrue(self.partner.vies_valid)
