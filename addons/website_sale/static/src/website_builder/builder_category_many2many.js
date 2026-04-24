import { BuilderMany2Many } from "@html_builder/core/building_blocks/builder_many2many";
import { BasicMany2Many } from "@html_builder/core/building_blocks/basic_many2many";
import { SelectMany2X } from "@html_builder/core/building_blocks/select_many2x";

class CategorySelectMany2X extends SelectMany2X {
    static template = "website_sale.CategorySelectMany2X";

    async search(searchValue) {
        const domain = Object.values(this.props.domain).filter((item) => item !== null);
        const selectedIds = this.props.selected.map((e) => e.id);
        if (selectedIds.length) {
            domain.push(["id", "not in", selectedIds]);
        }
        if (searchValue) {
            domain.push(["name", "ilike", searchValue]);
        }
        const results = await this.orm.searchRead(
            this.props.model,
            domain,
            [...new Set(this.props.fields).add("name")],
            { limit: this.state.limit + 1, order: "name asc" },
        );
        this.state.hasMore = results.length > this.state.limit;
        this.state.searchResults = results.slice(0, this.state.limit);
    }
}

class CategoryBasicMany2Many extends BasicMany2Many {
    static template = "website_sale.CategoryBasicMany2Many";
    static components = { SelectMany2X: CategorySelectMany2X };
}

export class BuilderCategoryMany2Many extends BuilderMany2Many {
    static template = "website_sale.BuilderCategoryMany2Many";
    static components = { ...BuilderMany2Many.components, BasicMany2Many: CategoryBasicMany2Many };
}
