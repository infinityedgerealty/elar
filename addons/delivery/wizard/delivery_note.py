# Part of Odoo. See LICENSE file for full copyright and licensing details.
from markupsafe import Markup

from odoo import _, api, fields, models
from odoo.fields import Command


class DeliveryNoteWizard(models.TransientModel):
    _name = "delivery.note.wizard"
    _description = "Delivery Note"

    allowed_carrier_ids = fields.Many2many(
        comodel_name="delivery.carrier", compute="_compute_allowed_carrier_ids"
    )
    carrier_id = fields.Many2one(
        string="Carrier",
        comodel_name="delivery.carrier",
        domain="[('id', 'in', allowed_carrier_ids)]",
    )
    carrier_tracking_ref = fields.Char(string="Tracking Reference", copy=False)
    carrier_tracking_url = fields.Char(
        string="Tracking URL", compute="_compute_carrier_tracking_url"
    )
    note_line_ids = fields.One2many(
        string="Operations", comodel_name="delivery.note.wizard.line", inverse_name="note_id"
    )
    name = fields.Char(string="Reference", default="/")
    so_reference = fields.Char(string="Order reference", related="sale_order_id.name")
    partner_id = fields.Many2one(
        string="Contact", comodel_name="res.partner", related="sale_order_id.partner_id"
    )
    sale_order_id = fields.Many2one(string="Sales Order", comodel_name="sale.order")
    shipping_date = fields.Datetime(
        string="Shipping Date",
        help="Date at which the delivery has been processed.",
        default=fields.Datetime.now,
    )

    # === COMPUTE METHODS ===#

    @api.depends("partner_id", "sale_order_id.company_id")
    def _compute_allowed_carrier_ids(self):
        for note in self:
            carriers = self.env["delivery.carrier"].search(
                self.env["delivery.carrier"]._check_company_domain(note.sale_order_id.company_id)
            )
            note.allowed_carrier_ids = (
                carriers.available_carriers(note.partner_id, note) if note.partner_id else carriers
            )

    @api.depends("carrier_id", "carrier_tracking_ref")
    def _compute_carrier_tracking_url(self):
        for note in self:
            if note.carrier_id.tracking_url:
                note.carrier_tracking_url = note.carrier_id.tracking_url.replace(
                    "<shipmenttrackingnumber>", note.carrier_tracking_ref
                )
            else:
                note.carrier_tracking_url = False

    # === BUSINESS METHODS ===#

    def action_confirm(self):
        for note in self:
            # If nothing delivered, do nothing
            if not any(line.product_uom_qty > 0 for line in note.note_line_ids):
                continue

            # Generate the name
            seq_date = (
                fields.Datetime.context_timestamp(self, note.shipping_date)
                if note.shipping_date
                else None
            )
            note.name = (
                self
                .env["ir.sequence"]
                .with_company(note.sale_order_id.company_id)
                .next_by_code("delivery.note.wizard", sequence_date=seq_date)
                or "/"
            )

            # Set the delivered quantities on the sale order
            note._update_qty_delivered()

            # Set the delivery line as delivered
            for line in note.sale_order_id.order_line:
                if line.is_delivery:
                    line.qty_delivered = line.product_uom_qty

            # Generate the message to be posted on the sale_order
            msg = _("A shipment has been confirmed with %s containing:", note.carrier_id.name)

            product_lines = Markup("<ul>")
            product_lines += Markup("").join([
                Markup("<li>%s</li>") % line._get_line_representation()
                for line in note.note_line_ids
                if line.product_uom_qty > 0
            ])
            product_lines += Markup("</ul>")

            tracking_url = (
                Markup('<a href="%s">%s</a>') % (note.carrier_tracking_url, _("Track Shipping"))
                if note.carrier_tracking_url
                else ""
            )
            message_body = Markup("%s%s%s") % (msg, product_lines, tracking_url)

            # Post the message on the sale order and send the confirmation email
            note.sale_order_id.message_post(body=message_body)
            note._send_confirmation_email()

    def action_cancel(self):
        self.unlink()

    def _send_confirmation_email(self):
        delivery_note_template = self.env.ref(
            "delivery.mail_template_data_delivery_note", raise_if_not_found=False
        )
        if not delivery_note_template:
            return
        for note in self:
            delivery_note_template.send_mail(
                note.id, email_values={"model": "sale.order", "res_id": note.sale_order_id.id}
            )

    def _update_qty_delivered(self):
        """For each line, set the delivered quantity on the sale order."""
        self.ensure_one()
        for line in self.note_line_ids:
            # Set the delivered quantity on the sale order
            line.sale_order_line_id.qty_delivered += line.product_uom_qty

    def _create_from_sale_order(self, sale_order):
        """Create a delivery note from a sale order."""
        if not sale_order.show_deliver_button:
            return None

        return self.env["delivery.note.wizard"].create({
            "carrier_id": sale_order.carrier_id.id,
            "sale_order_id": sale_order.id,
            "note_line_ids": [
                Command.create({
                    "product_uom_qty": line.product_uom_qty - line.qty_delivered,
                    "quantity_ordered": line.product_uom_qty - line.qty_delivered,
                    "sale_order_line_id": line.id,
                })
                for line in sale_order.order_line.filtered(
                    lambda line: line.product_id.type == "consu"
                )
            ],
        })

    def _get_report_lang(self):
        """Determine language to use for translated description."""
        return self.partner_id.lang or self.env.lang
