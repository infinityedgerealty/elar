# Part of Odoo. See LICENSE file for full copyright and licensing details.

from odoo import api, models


class ProductTemplate(models.Model):
    _inherit = "product.template"

    @api.model
    def _load_pos_data_fields(self, config):
        fields = super()._load_pos_data_fields(config)
        if self.env.company.country_id.code == 'IN':
            fields += ['l10n_in_hsn_code']
        return fields

    def _prepare_urbanpiper_product_tags(self, urbanpiper_store):
        """
        Extend UrbanPiper product tags for Indian providers.

        For providers based in India, products with any tax rate other than 5%
        are considered packaged goods and must include the `packaged-good` tag.
        Doc: https://api-docs.urbanpiper.com/downstream/resources/food-aggregator-specific-constraints#zomato-zomato
        """
        tags = super()._prepare_urbanpiper_product_tags(urbanpiper_store)
        if urbanpiper_store.country_code != 'IN':
            return tags

        if any(val != 5.00 for val in self.taxes_id.mapped('amount')):
            default_tags = tags.setdefault('default', [])
            if 'packaged-good' not in tags:
                default_tags.append('packaged-good')
        return tags
