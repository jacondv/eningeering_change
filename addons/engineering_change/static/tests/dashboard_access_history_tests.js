/** @odoo-module **/

import { EngineeringChangeDashboard } from "../src/dashboard/engineering_change_dashboard";

QUnit.module("engineering_change dashboard access history", (hooks) => {
    let storageKey;

    hooks.beforeEach(() => {
        storageKey = `engineering_change.dashboard.test.${Date.now()}.${Math.random()}`;
    });

    hooks.afterEach(() => {
        localStorage.removeItem(storageKey);
    });

    function makeDashboard() {
        const dashboard = Object.create(EngineeringChangeDashboard.prototype);
        dashboard.accessHistoryStorageKey = storageKey;
        dashboard._accessHistoryWarningShown = false;
        dashboard.notificationMessages = [];
        dashboard.notification = {
            add(message) {
                dashboard.notificationMessages.push(message);
            },
        };
        dashboard.state = {
            accessHistoryAvailable: true,
            frequentlyAccessed: [],
            frequentlyAccessedError: false,
            accessSort: { field: "count", direction: "desc" },
        };
        return dashboard;
    }

    QUnit.test("counts individual request and action opens", async (assert) => {
        const dashboard = makeDashboard();
        dashboard.action = { doAction() {} };
        dashboard.orm = {
            async call() {
                return { type: "ir.actions.act_window" };
            },
        };

        dashboard.openRecord("engineering.change", 31);
        dashboard.openRecord("engineering.change", 31);
        dashboard.openRecord("res.partner", 55);
        await dashboard.openTask(31);

        const stored = JSON.parse(localStorage.getItem(storageKey));
        assert.strictEqual(stored.version, 1);
        assert.strictEqual(
            stored.entries.find((entry) => entry.model === "engineering.change" && entry.id === 31).count,
            2
        );
        assert.strictEqual(
            stored.entries.find((entry) => entry.model === "project.task" && entry.id === 31).count,
            1
        );
        assert.strictEqual(stored.entries.some((entry) => entry.id === 55), false);
    });

    QUnit.test("loads accessible records and sorts by count or request ID", async (assert) => {
        const dashboard = makeDashboard();
        localStorage.setItem(storageKey, JSON.stringify({
            version: 1,
            entries: [
                { model: "engineering.change", id: 31, count: 3, lastAccessed: 3 },
                { model: "engineering.change", id: 32, count: 1, lastAccessed: 2 },
                { model: "project.task", id: 42, count: 1, lastAccessed: 1 },
                { model: "engineering.change", id: 99, count: 9, lastAccessed: 4 },
            ],
        }));
        dashboard.orm = {
            async searchRead(model, domain) {
                const ids = domain[0][2];
                if (model === "engineering.change") {
                    return [
                        { id: 31, name: "EC 10", title: "Request ten" },
                        { id: 32, name: "EC 2", title: "Request two" },
                    ].filter((record) => ids.includes(record.id));
                }
                return [
                    { id: 42, name: "Action one", change_id: [31, "EC 10"] },
                ].filter((record) => ids.includes(record.id));
            },
        };

        dashboard.state.frequentlyAccessed = await dashboard._loadFrequentlyAccessed();
        assert.deepEqual(
            dashboard.sortedFrequentlyAccessed.map((record) => record.id),
            [31, 32, 42],
            "default ordering puts the most-accessed record first and omits inaccessible records"
        );

        dashboard.sortFrequentlyAccessed("requestId");
        assert.deepEqual(
            dashboard.sortedFrequentlyAccessed.map((record) => record.id),
            [32, 31, 42],
            "request IDs sort naturally and Actions use their parent request ID"
        );

        dashboard.sortFrequentlyAccessed("requestId");
        assert.strictEqual(dashboard.state.accessSort.direction, "desc");
    });

    QUnit.test("reports malformed local history instead of treating it as empty", (assert) => {
        const dashboard = makeDashboard();
        localStorage.setItem(storageKey, "{");

        assert.deepEqual(dashboard._readAccessHistory(), []);
        assert.strictEqual(dashboard.state.accessHistoryAvailable, false);
        assert.strictEqual(dashboard.notificationMessages.length, 1);
    });
});
