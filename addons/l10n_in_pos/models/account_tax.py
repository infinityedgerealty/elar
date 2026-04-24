from odoo import api, models


class AccountTax(models.Model):
    _inherit = 'account.tax'

    @api.model
    def _load_pos_data_fields(self, config):
        fields = super()._load_pos_data_fields(config)
        fields += ['l10n_in_gst_tax_type']
        return fields

    def prepare_urbanpiper_data(self, config, product_ids):
        self.ensure_one()
        tax_data = super().prepare_urbanpiper_data(config, product_ids)
        if self.company_id.country_code != 'IN' or not tax_data:
            return tax_data

        sgst_group, cgst_group = map(
            self.env['account.chart.template'].with_company(self.company_id).ref,
            ('sgst_group', 'cgst_group')
        )
        if self.tax_group_id not in [sgst_group, cgst_group]:
            return False
        tax_title = 'CGST' if self.tax_group_id == cgst_group else 'SGST'
        return {
            **tax_data,
            'code': tax_title + '_P',
            'title': tax_title,
        }
