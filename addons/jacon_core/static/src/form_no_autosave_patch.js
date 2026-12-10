import { patch } from "@web/core/utils/patch";
import { FormController } from "@web/views/form/form_controller";

// System-wide: don't auto-save a form when the browser tab/window loses
// visibility (switching tab, minimizing). Odoo's FormController saves on
// document "visibilitychange" by default; here a form is only saved when
// the user clicks Save (or when leaving the record, which Odoo still
// handles through beforeLeave/beforeUnload). Same no-op override Odoo
// itself uses in SettingsFormController.
patch(FormController.prototype, {
    beforeVisibilityChange() {},
});
