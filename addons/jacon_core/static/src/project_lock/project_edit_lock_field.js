import { Component } from "@odoo/owl";
import { registry } from "@web/core/registry";
import { standardFieldProps } from "@web/views/fields/standard_field_props";

export class ProjectEditLockField extends Component {
    static template = "jacon_core.ProjectEditLockField";
    static props = { ...standardFieldProps };

    get isNewRecord() {
        return !this.props.record.resId;
    }

    get isUnlocked() {
        return this.props.record.data[this.props.name];
    }

    unlock() {
        this.props.record.update({ [this.props.name]: true });
    }

    lock() {
        this.props.record.update({ [this.props.name]: false });
    }
}

export const projectEditLockField = {
    component: ProjectEditLockField,
};

registry.category("fields").add("project_edit_lock_button", projectEditLockField);
