import { test, expect } from "@odoo/hoot";
import { mountWithCleanup } from "@web/../tests/web_test_helpers";
import { setupPosEnv } from "../utils";
import { definePosModels } from "../data/generate_model_definitions";
import { ProductConfiguratorPopup } from "@point_of_sale/app/components/popups/product_configurator_popup/product_configurator_popup";
import { ComboConfiguratorPopup } from "@point_of_sale/app/components/popups/combo_configurator_popup/combo_configurator_popup";

definePosModels();

const createAttribute = (store, name, displayType, createVariant = "no_variant") =>
    store.models["product.attribute"].create({
        name,
        display_type: displayType,
        create_variant: createVariant,
        template_value_ids: [],
        attribute_line_ids: [],
    });

const createAttributeValue = (store, attribute, name, { id, isCustom = false } = {}) =>
    store.models["product.template.attribute.value"].create({
        id,
        name,
        attribute_id: attribute,
        is_custom: isCustom,
        price_extra: 0,
        excluded_value_ids: [],
    });

const createConfigurableChair = (store) => {
    const color = createAttribute(store, "Color", "color");
    const material = createAttribute(store, "Material", "select");
    const fabric = createAttribute(store, "Fabrics", "radio");
    const options = createAttribute(store, "Options", "multi");

    const blue = createAttributeValue(store, color, "Blue", { id: 9801 });
    const wood = createAttributeValue(store, material, "Wood", { id: 9802 });
    const other = createAttributeValue(store, fabric, "Other", { id: 9803, isCustom: true });
    const cushion = createAttributeValue(store, options, "Cushion", { id: 9804 });
    const headrest = createAttributeValue(store, options, "Headrest", { id: 9805 });

    const product = store.models["product.product"].create({
        id: 9810,
        name: "Configurable Chair",
        product_tmpl_id: store.models["product.template"].get(5),
        display_name: "Configurable Chair",
        lst_price: 10,
        standard_price: 0,
        barcode: false,
        default_code: false,
        product_template_attribute_value_ids: [],
        product_template_variant_value_ids: [],
        product_tag_ids: [],
        pos_categ_ids: [1],
    });
    const template = store.models["product.template"].create({
        id: 9811,
        name: "Configurable Chair",
        display_name: "Configurable Chair",
        available_in_pos: true,
        active: true,
        type: "consu",
        uom_id: store.models["uom.uom"].get(1),
        tracking: "none",
        taxes_id: [],
        product_variant_ids: [product],
        attribute_line_ids: [
            store.models["product.template.attribute.line"].create({
                attribute_id: color,
                product_template_value_ids: [blue],
            }),
            store.models["product.template.attribute.line"].create({
                attribute_id: material,
                product_template_value_ids: [wood],
            }),
            store.models["product.template.attribute.line"].create({
                attribute_id: fabric,
                product_template_value_ids: [other],
            }),
            store.models["product.template.attribute.line"].create({
                attribute_id: options,
                product_template_value_ids: [cushion, headrest],
            }),
        ],
        combo_ids: [],
        pos_categ_ids: [store.models["pos.category"].get(1)],
    });
    product.product_tmpl_id = template;

    return {
        template,
        values: { blue, wood, other, cushion, headrest },
        payload: {
            attribute_value_ids: [blue.id, wood.id, other.id, cushion.id, headrest.id],
            attribute_custom_values: { [other.id]: "Azerty" },
            price_extra: 0,
            qty: 1,
        },
    };
};

const createSimpleComboItem = (store, id, name) => {
    const productTmpl = store.models["product.template"].create({
        id,
        name,
        display_name: name,
        available_in_pos: true,
        active: true,
        type: "consu",
        uom_id: store.models["uom.uom"].get(1),
        tracking: "none",
        taxes_id: [],
        product_variant_ids: [],
        attribute_line_ids: [],
        combo_ids: [],
        pos_categ_ids: [store.models["pos.category"].get(1)],
    });
    const product = store.models["product.product"].create({
        id,
        name,
        product_tmpl_id: productTmpl,
        display_name: name,
        lst_price: 10,
        standard_price: 0,
        barcode: false,
        default_code: false,
        product_template_attribute_value_ids: [],
        product_template_variant_value_ids: [],
        product_tag_ids: [],
        pos_categ_ids: [1],
    });
    return store.models["product.combo.item"].create({
        id: id + 100,
        combo_id: false,
        product_id: product,
        extra_price: 0,
    });
};

const createComboProduct = (store, configurableProduct) => {
    const product2 = createSimpleComboItem(store, 9821, "Combo Product 2");
    const configurableChair = store.models["product.combo.item"].create({
        id: 9822,
        combo_id: false,
        product_id: configurableProduct.template.product_variant_ids[0],
        extra_price: 0,
    });
    const product6 = createSimpleComboItem(store, 9823, "Combo Product 6");
    const combo1 = store.models["product.combo"].create({
        id: 9861,
        name: "Combo 1",
        combo_item_ids: [product2],
        base_price: 10,
        qty_free: 1,
        qty_max: 1,
        is_upsell: false,
        sequence: 1,
    });
    const combo2 = store.models["product.combo"].create({
        id: 9862,
        name: "Combo 2",
        combo_item_ids: [configurableChair],
        base_price: 10,
        qty_free: 1,
        qty_max: 2,
        is_upsell: false,
        sequence: 2,
    });
    const combo3 = store.models["product.combo"].create({
        id: 9863,
        name: "Combo 3",
        combo_item_ids: [product6],
        base_price: 10,
        qty_free: 1,
        qty_max: 1,
        is_upsell: false,
        sequence: 3,
    });
    product2.combo_id = combo1;
    configurableChair.combo_id = combo2;
    product6.combo_id = combo3;

    const comboVariant = store.models["product.product"].create({
        id: 9864,
        name: "Office Combo",
        product_tmpl_id: store.models["product.template"].get(7),
        display_name: "Office Combo",
        lst_price: 30,
        standard_price: 0,
        barcode: false,
        default_code: false,
        product_template_attribute_value_ids: [],
        product_template_variant_value_ids: [],
        product_tag_ids: [],
        pos_categ_ids: [1],
    });
    const comboTemplate = store.models["product.template"].create({
        id: 9865,
        name: "Office Combo",
        display_name: "Office Combo",
        available_in_pos: true,
        active: true,
        type: "combo",
        uom_id: store.models["uom.uom"].get(1),
        tracking: "none",
        taxes_id: [],
        product_variant_ids: [comboVariant],
        attribute_line_ids: [],
        combo_ids: [combo1, combo2, combo3],
        pos_categ_ids: [store.models["pos.category"].get(1)],
    });
    comboVariant.product_tmpl_id = comboTemplate;

    return {
        template: comboTemplate,
        items: { product2, configurableChair, product6 },
    };
};

const expectConfiguredChairLine = (line) => {
    expect(line.getFullProductName()).toBe(
        "Configurable Chair (Blue, Wood, Fabrics: Other: Azerty, Cushion, Headrest)"
    );
    expect(line.selectedAttributes[line.attribute_value_ids[0].attribute_id.id].selected.name).toBe(
        "Blue"
    );
    expect(line.custom_attribute_value_ids[0].custom_product_template_attribute_value_id.name).toBe(
        "Other"
    );
    expect(line.custom_attribute_value_ids[0].custom_value).toBe("Azerty");
};

test("custom attribute alone displayed", async () => {
    const store = await setupPosEnv();
    const attribute = store.models["product.attribute"].create({
        name: "Custom",
        display_type: "radio",
        create_variant: "no_variant",
        template_value_ids: [],
        attribute_line_ids: [],
    });
    const customValue = store.models["product.template.attribute.value"].create({
        name: "Custom",
        attribute_id: attribute,
        is_custom: true,
        price_extra: 0,
        excluded_value_ids: [],
    });
    const attributeLine = store.models["product.template.attribute.line"].create({
        attribute_id: attribute,
        product_template_value_ids: [customValue],
    });
    const product = store.models["product.template"].create({
        name: "Only Custom",
        display_name: "Only Custom",
        available_in_pos: true,
        active: true,
        type: "consu",
        uom_id: store.models["uom.uom"].get(1),
        tracking: "none",
        taxes_id: [],
        product_variant_ids: [store.models["product.product"].get(5)],
        attribute_line_ids: [attributeLine],
        combo_ids: [],
        pos_categ_ids: [store.models["pos.category"].get(1)],
    });

    expect(Object.keys(product.isConfigurable()).length > 0).toBe(true);
    expect(product.needToConfigure()).toBe(true);
    expect(product.attribute_line_ids[0].product_template_value_ids[0].is_custom).toBe(true);
});

test("combo variant mix uses selected variant and attributes", async () => {
    const store = await setupPosEnv();
    const order = store.addNewOrder();

    const colorAttribute = store.models["product.attribute"].create({
        name: "Color",
        display_type: "radio",
        create_variant: "no_variant",
        template_value_ids: [],
        attribute_line_ids: [],
    });
    const sizeAttribute = store.models["product.attribute"].create({
        name: "Size",
        display_type: "radio",
        create_variant: "always",
        template_value_ids: [],
        attribute_line_ids: [],
    });

    const blue = store.models["product.template.attribute.value"].create({
        id: 9501,
        name: "Blue",
        attribute_id: colorAttribute,
        is_custom: false,
        price_extra: 0,
        excluded_value_ids: [],
    });
    const small = store.models["product.template.attribute.value"].create({
        id: 9502,
        name: "Small",
        attribute_id: sizeAttribute,
        is_custom: false,
        price_extra: 0,
        excluded_value_ids: [],
    });
    const large = store.models["product.template.attribute.value"].create({
        id: 9503,
        name: "Large",
        attribute_id: sizeAttribute,
        is_custom: false,
        price_extra: 0,
        excluded_value_ids: [],
    });

    const variantSmall = store.models["product.product"].create({
        id: 9510,
        product_tmpl_id: store.models["product.template"].get(5),
        display_name: "Test Product (Small)",
        lst_price: 10,
        standard_price: 0,
        barcode: false,
        default_code: false,
        product_template_attribute_value_ids: [small],
        product_template_variant_value_ids: [small],
        product_tag_ids: [],
        pos_categ_ids: [1],
    });
    const variantLarge = store.models["product.product"].create({
        id: 9511,
        product_tmpl_id: store.models["product.template"].get(5),
        display_name: "Test Product (Large)",
        lst_price: 10,
        standard_price: 0,
        barcode: false,
        default_code: false,
        product_template_attribute_value_ids: [large],
        product_template_variant_value_ids: [large],
        product_tag_ids: [],
        pos_categ_ids: [1],
    });

    store.models["product.template"].create({
        id: 9520,
        name: "Test Product",
        display_name: "Test Product",
        available_in_pos: true,
        active: true,
        type: "consu",
        uom_id: store.models["uom.uom"].get(1),
        tracking: "none",
        taxes_id: [],
        product_variant_ids: [variantSmall, variantLarge],
        combo_ids: [],
        pos_categ_ids: [store.models["pos.category"].get(1)],
        attribute_line_ids: [
            store.models["product.template.attribute.line"].create({
                attribute_id: colorAttribute,
                product_template_value_ids: [blue],
            }),
            store.models["product.template.attribute.line"].create({
                attribute_id: sizeAttribute,
                product_template_value_ids: [small, large],
            }),
        ],
    });

    const combo = store.models["product.combo"].create({
        id: 9530,
        name: "Test Combo",
        base_price: 20,
        qty_free: 1,
        qty_max: 1,
        is_upsell: false,
        combo_item_ids: [
            store.models["product.combo.item"].create({
                id: 9531,
                combo_id: false,
                product_id: variantSmall,
                extra_price: 0,
            }),
            store.models["product.combo.item"].create({
                id: 9532,
                combo_id: false,
                product_id: variantLarge,
                extra_price: 0,
            }),
        ],
    });
    combo.combo_item_ids.forEach((item) => {
        item.combo_id = combo;
    });

    const comboProductTemplate = store.models["product.template"].create({
        id: 9540,
        name: "Test Product Combo",
        display_name: "Test Product Combo",
        available_in_pos: true,
        active: true,
        type: "combo",
        uom_id: store.models["uom.uom"].get(1),
        tracking: "none",
        taxes_id: [],
        product_variant_ids: [store.models["product.product"].get(7)],
        combo_ids: [combo],
        pos_categ_ids: [store.models["pos.category"].get(1)],
        attribute_line_ids: [],
    });

    await store.addLineToOrder(
        {
            product_tmpl_id: comboProductTemplate,
            qty: 1,
            payload: [
                [
                    {
                        combo_item_id: combo.combo_item_ids[1],
                        qty: 1,
                        configuration: {
                            attribute_value_ids: [blue.id, large.id],
                            attribute_custom_values: {},
                        },
                    },
                ],
            ],
        },
        order
    );

    const comboLine = order.lines.find((l) => l.combo_parent_id);
    expect(Boolean(comboLine)).toBe(true);
    expect(comboLine.product_id.id).toBe(variantLarge.id);
    expect(comboLine.attribute_value_ids.map((v) => v.name).sort()).toEqual(["Blue", "Large"]);
});

test("line configurators product", async () => {
    const store = await setupPosEnv();
    const order = store.addNewOrder();
    const configurableProduct = createConfigurableChair(store);

    const line = await store.addLineToOrder(
        {
            product_tmpl_id: configurableProduct.template,
            payload: configurableProduct.payload,
            qty: 1,
        },
        order
    );

    expectConfiguredChairLine(line);

    const popup = await mountWithCleanup(ProductConfiguratorPopup, {
        props: {
            productTemplate: configurableProduct.template,
            line,
            getPayload: () => {},
            close: () => {},
        },
    });
    const selectedAttributes = popup.state.attributes;
    expect(selectedAttributes[configurableProduct.values.blue.attribute_id.id].selected.name).toBe(
        "Blue"
    );
    expect(selectedAttributes[configurableProduct.values.wood.attribute_id.id].selected.name).toBe(
        "Wood"
    );
    expect(selectedAttributes[configurableProduct.values.other.attribute_id.id].selected.name).toBe(
        "Other"
    );
    expect(selectedAttributes[configurableProduct.values.other.attribute_id.id].custom_value).toBe(
        "Azerty"
    );
    expect(
        selectedAttributes[configurableProduct.values.cushion.attribute_id.id].selected.map(
            (value) => value.name
        )
    ).toEqual(["Cushion", "Headrest"]);
});

test("line configurators combo", async () => {
    const store = await setupPosEnv();
    const order = store.addNewOrder();
    const configurableProduct = createConfigurableChair(store);
    const comboProduct = createComboProduct(store, configurableProduct);

    const parentLine = await store.addLineToOrder(
        {
            product_tmpl_id: comboProduct.template,
            qty: 1,
            payload: [
                [
                    { combo_item_id: comboProduct.items.product2, qty: 1 },
                    {
                        combo_item_id: comboProduct.items.configurableChair,
                        qty: 1,
                        configuration: {
                            attribute_value_ids: configurableProduct.payload.attribute_value_ids,
                            attribute_custom_values:
                                configurableProduct.payload.attribute_custom_values,
                        },
                    },
                    { combo_item_id: comboProduct.items.product6, qty: 1 },
                ],
            ],
        },
        order
    );

    const childLines = parentLine.getAllLinesInCombo().filter((line) => line.combo_item_id);
    expect(childLines.map((line) => line.product_id.name)).toEqual([
        "Combo Product 6",
        "Configurable Chair",
        "Combo Product 2",
    ]);
    const configuredComboLine = childLines.find(
        (line) => line.product_id.name === "Configurable Chair"
    );
    expectConfiguredChairLine(configuredComboLine);

    const popup = await mountWithCleanup(ComboConfiguratorPopup, {
        props: {
            productTemplate: comboProduct.template,
            line: parentLine,
            getPayload: () => {},
            close: () => {},
        },
    });
    expect(
        popup.state.qty[comboProduct.items.product2.combo_id.id][comboProduct.items.product2.id]
    ).toBe(1);
    expect(
        popup.state.qty[comboProduct.items.configurableChair.combo_id.id][
            comboProduct.items.configurableChair.id
        ]
    ).toBe(1);
    expect(
        popup.state.qty[comboProduct.items.product6.combo_id.id][comboProduct.items.product6.id]
    ).toBe(1);
    expect(
        popup.state.configuration[comboProduct.items.configurableChair.id].attribute_value_ids
    ).toEqual(configurableProduct.payload.attribute_value_ids);
    expect(
        popup.state.configuration[comboProduct.items.configurableChair.id].attribute_custom_values
    ).toEqual(configurableProduct.payload.attribute_custom_values);
});

test("configurator auto payload computes no variant extra", async () => {
    const store = await setupPosEnv();
    const alwaysAttr = store.models["product.attribute"].create({
        name: "Size",
        display_type: "radio",
        create_variant: "always",
        template_value_ids: [],
        attribute_line_ids: [],
    });
    const noVariantAttr = store.models["product.attribute"].create({
        name: "Flavor",
        display_type: "radio",
        create_variant: "no_variant",
        template_value_ids: [],
        attribute_line_ids: [],
    });

    const sizeSmall = store.models["product.template.attribute.value"].create({
        id: 9701,
        name: "Small",
        attribute_id: alwaysAttr,
        is_custom: false,
        price_extra: 5,
        excluded_value_ids: [],
    });
    const flavorSugar = store.models["product.template.attribute.value"].create({
        id: 9702,
        name: "Sugar",
        attribute_id: noVariantAttr,
        is_custom: false,
        price_extra: 2,
        excluded_value_ids: [],
    });

    const product = store.models["product.template"].create({
        id: 9703,
        name: "Donut",
        display_name: "Donut",
        available_in_pos: true,
        active: true,
        type: "consu",
        uom_id: store.models["uom.uom"].get(1),
        tracking: "none",
        taxes_id: [],
        product_variant_ids: [store.models["product.product"].get(5)],
        attribute_line_ids: [
            store.models["product.template.attribute.line"].create({
                attribute_id: alwaysAttr,
                product_template_value_ids: [sizeSmall],
            }),
            store.models["product.template.attribute.line"].create({
                attribute_id: noVariantAttr,
                product_template_value_ids: [flavorSugar],
            }),
        ],
        combo_ids: [],
        pos_categ_ids: [store.models["pos.category"].get(1)],
    });

    const payload = await store.openConfigurator(product);
    expect(payload.attribute_value_ids.sort((a, b) => a - b)).toEqual([9701, 9702]);
    expect(payload.price_extra).toBe(2);
    expect(payload.quantity).toBe(1);
});

test("configurator preset variant keeps matching always values", async () => {
    const store = await setupPosEnv();
    const alwaysAttr = store.models["product.attribute"].create({
        name: "Size",
        display_type: "radio",
        create_variant: "always",
        template_value_ids: [],
        attribute_line_ids: [],
    });
    const noVariantAttr = store.models["product.attribute"].create({
        name: "Color",
        display_type: "radio",
        create_variant: "no_variant",
        template_value_ids: [],
        attribute_line_ids: [],
    });
    const sizeSmall = store.models["product.template.attribute.value"].create({
        id: 9710,
        name: "Small",
        attribute_id: alwaysAttr,
        is_custom: false,
        price_extra: 0,
        excluded_value_ids: [],
    });
    const sizeLarge = store.models["product.template.attribute.value"].create({
        id: 9711,
        name: "Large",
        attribute_id: alwaysAttr,
        is_custom: false,
        price_extra: 0,
        excluded_value_ids: [],
    });
    const colorBlue = store.models["product.template.attribute.value"].create({
        id: 9712,
        name: "Blue",
        attribute_id: noVariantAttr,
        is_custom: false,
        price_extra: 1,
        excluded_value_ids: [],
    });

    const variantLarge = store.models["product.product"].create({
        id: 9713,
        product_tmpl_id: store.models["product.template"].get(5),
        display_name: "Tee (Large)",
        lst_price: 10,
        standard_price: 0,
        barcode: false,
        default_code: false,
        product_template_attribute_value_ids: [sizeLarge],
        product_template_variant_value_ids: [sizeLarge],
        product_tag_ids: [],
        pos_categ_ids: [1],
    });

    const product = store.models["product.template"].create({
        id: 9714,
        name: "Tee",
        display_name: "Tee",
        available_in_pos: true,
        active: true,
        type: "consu",
        uom_id: store.models["uom.uom"].get(1),
        tracking: "none",
        taxes_id: [],
        product_variant_ids: [variantLarge],
        attribute_line_ids: [
            store.models["product.template.attribute.line"].create({
                attribute_id: alwaysAttr,
                product_template_value_ids: [sizeSmall, sizeLarge],
            }),
            store.models["product.template.attribute.line"].create({
                attribute_id: noVariantAttr,
                product_template_value_ids: [colorBlue],
            }),
        ],
        combo_ids: [],
        pos_categ_ids: [store.models["pos.category"].get(1)],
    });

    const payload = await store.openConfigurator(product, { presetVariant: variantLarge });
    expect(payload.attribute_value_ids.sort((a, b) => a - b)).toEqual([9711, 9712]);
    expect(payload.price_extra).toBe(1);
});

test("handle configurable product builds custom attribute commands", async () => {
    const store = await setupPosEnv();
    const alwaysAttr = store.models["product.attribute"].create({
        name: "Size",
        display_type: "radio",
        create_variant: "always",
        template_value_ids: [],
        attribute_line_ids: [],
    });
    const customAttr = store.models["product.attribute"].create({
        name: "Message",
        display_type: "radio",
        create_variant: "no_variant",
        template_value_ids: [],
        attribute_line_ids: [],
    });
    const sizeLarge = store.models["product.template.attribute.value"].create({
        id: 9720,
        name: "Large",
        attribute_id: alwaysAttr,
        is_custom: false,
        price_extra: 0,
        excluded_value_ids: [],
    });
    const customValue = store.models["product.template.attribute.value"].create({
        id: 9721,
        name: "Custom",
        attribute_id: customAttr,
        is_custom: true,
        price_extra: 0,
        excluded_value_ids: [],
    });

    const variantLarge = store.models["product.product"].create({
        id: 9722,
        product_tmpl_id: store.models["product.template"].get(5),
        display_name: "Cup (Large)",
        lst_price: 10,
        standard_price: 0,
        barcode: false,
        default_code: false,
        product_template_attribute_value_ids: [sizeLarge],
        product_template_variant_value_ids: [sizeLarge],
        product_tag_ids: [],
        pos_categ_ids: [1],
    });

    const product = store.models["product.template"].create({
        id: 9723,
        name: "Cup",
        display_name: "Cup",
        available_in_pos: true,
        active: true,
        type: "consu",
        uom_id: store.models["uom.uom"].get(1),
        tracking: "none",
        taxes_id: [],
        product_variant_ids: [variantLarge],
        attribute_line_ids: [
            store.models["product.template.attribute.line"].create({
                attribute_id: alwaysAttr,
                product_template_value_ids: [sizeLarge],
            }),
            store.models["product.template.attribute.line"].create({
                attribute_id: customAttr,
                product_template_value_ids: [customValue],
            }),
        ],
        combo_ids: [],
        pos_categ_ids: [store.models["pos.category"].get(1)],
    });

    const values = {
        product_tmpl_id: product,
        product_id: product.product_variant_ids[0],
        qty: 1,
        price_extra: 0,
        payload: {
            attribute_value_ids: [9720, 9721],
            attribute_custom_values: { 9721: "Happy Birthday" },
            price_extra: 3,
            qty: 2,
        },
    };

    const result = await store.handleConfigurableProduct(values, product, {}, true);
    expect(result).toBe(undefined);
    expect(values.product_id.id).toBe(variantLarge.id);
    expect(values.qty).toBe(2);
    expect(values.price_extra).toBe(3);
    expect(values.attribute_value_ids).toHaveLength(2);
    expect(values.custom_attribute_value_ids).toHaveLength(1);
    expect(values.custom_attribute_value_ids[0][1].custom_value).toBe("Happy Birthday");
});

test("single non-custom choice is not configurable", async () => {
    const store = await setupPosEnv();
    const attr = store.models["product.attribute"].create({
        name: "One Choice",
        display_type: "radio",
        create_variant: "no_variant",
        template_value_ids: [],
        attribute_line_ids: [],
    });
    const onlyValue = store.models["product.template.attribute.value"].create({
        id: 9730,
        name: "Default",
        attribute_id: attr,
        is_custom: false,
        price_extra: 0,
        excluded_value_ids: [],
    });
    const product = store.models["product.template"].create({
        id: 9731,
        name: "Simple Product",
        display_name: "Simple Product",
        available_in_pos: true,
        active: true,
        type: "consu",
        uom_id: store.models["uom.uom"].get(1),
        tracking: "none",
        taxes_id: [],
        product_variant_ids: [store.models["product.product"].get(5)],
        attribute_line_ids: [
            store.models["product.template.attribute.line"].create({
                attribute_id: attr,
                product_template_value_ids: [onlyValue],
            }),
        ],
        combo_ids: [],
        pos_categ_ids: [store.models["pos.category"].get(1)],
    });

    expect(product.isConfigurable()).toBe(undefined);
    expect(product.needToConfigure()).toBe(undefined);
});
