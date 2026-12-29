/** @odoo-module **/

import { Component, onWillStart, onWillUpdateProps, useState } from "@odoo/owl";
import { registry } from "@web/core/registry";
import { user } from "@web/core/user";
import { useService } from "@web/core/utils/hooks";
import { session } from "@web/session";
import { Layout } from "@web/search/layout";
import { SearchBar } from "@web/search/search_bar/search_bar";
import { useSearchBarToggler } from "@web/search/search_bar/search_bar_toggler";

const MODEL = "engineering.change";
const ACCESS_HISTORY_STORAGE_KEY = "engineering_change.dashboard.access_history";
const ACCESS_HISTORY_VERSION = 1;
const ACCESS_HISTORY_LIMIT = 500;
const TRACKED_ACCESS_MODELS = new Set([MODEL, "project.task"]);

function makeAccessHistoryStorageKey() {
    if (typeof session.db !== "string" || !session.db ||
        !Number.isInteger(user.userId) || user.userId <= 0) {
        throw new Error("The current database or user is unavailable.");
    }
    return `${ACCESS_HISTORY_STORAGE_KEY}.${encodeURIComponent(session.db)}.${user.userId}`;
}

// Stands in for a list view's controller (see view_engineering_change_dashboard):
// the search bar's domain arrives as props.domain and every figure is reloaded from it.
export class EngineeringChangeDashboard extends Component {
    static template = "engineering_change.Dashboard";
    static components = { Layout, SearchBar };
    static props = ["*"];

    setup() {
        this.orm = useService("orm");
        this.action = useService("action");
        this.notification = useService("notification");
        this.searchBarToggler = useSearchBarToggler();
        this.state = useState({
            data: null,
            frequentlyAccessed: [],
            frequentlyAccessedError: false,
            accessHistoryAvailable: true,
            hasSavedAccessHistory: false,
            accessSort: { field: "count", direction: "desc" },
        });
        this._accessHistoryWarningShown = false;
        try {
            this.accessHistoryStorageKey = makeAccessHistoryStorageKey();
        } catch (error) {
            this.accessHistoryStorageKey = null;
            this._warnAccessHistoryUnavailable(error);
        }
        onWillStart(() => this.load(this.props.domain));
        onWillUpdateProps((nextProps) => this.load(nextProps.domain));
    }

    _warnAccessHistoryUnavailable(error) {
        if (this._accessHistoryWarningShown) {
            return;
        }
        this._accessHistoryWarningShown = true;
        this.state.accessHistoryAvailable = false;
        this.notification.add(
            `Frequently Accessed history is unavailable in this browser: ${error.message || String(error)}`,
            { type: "warning" }
        );
    }

    _readAccessHistory() {
        if (!this.accessHistoryStorageKey) {
            return null;
        }
        let raw;
        try {
            raw = localStorage.getItem(this.accessHistoryStorageKey);
        } catch (error) {
            this._warnAccessHistoryUnavailable(error);
            return null;
        }
        if (!raw) {
            this.state.accessHistoryAvailable = true;
            return [];
        }

        let stored;
        try {
            stored = JSON.parse(raw);
        } catch (error) {
            this._warnAccessHistoryUnavailable(error);
            return [];
        }
        if (stored?.version !== ACCESS_HISTORY_VERSION || !Array.isArray(stored.entries)) {
            this._warnAccessHistoryUnavailable(new Error("saved data is invalid"));
            return [];
        }

        this.state.accessHistoryAvailable = true;
        const entriesByRecord = new Map();
        for (const entry of stored.entries) {
            if (!entry || typeof entry !== "object" ||
                !TRACKED_ACCESS_MODELS.has(entry.model) ||
                !Number.isSafeInteger(entry.id) || entry.id <= 0 ||
                !Number.isSafeInteger(entry.count) || entry.count <= 0 ||
                !Number.isFinite(entry.lastAccessed)) {
                this._warnAccessHistoryUnavailable(new Error("saved data is invalid"));
                continue;
            }
            const key = `${entry.model}:${entry.id}`;
            const existing = entriesByRecord.get(key);
            if (existing) {
                existing.count = Math.min(Number.MAX_SAFE_INTEGER, existing.count + entry.count);
                existing.lastAccessed = Math.max(existing.lastAccessed, entry.lastAccessed);
            } else {
                entriesByRecord.set(key, { ...entry });
            }
        }
        return [...entriesByRecord.values()]
            .sort((left, right) => right.lastAccessed - left.lastAccessed)
            .slice(0, ACCESS_HISTORY_LIMIT);
    }

    _trackRecordAccess(model, id) {
        const recordId = Number(id);
        if (!TRACKED_ACCESS_MODELS.has(model) || !Number.isSafeInteger(recordId) || recordId <= 0) {
            throw new Error(`Invalid dashboard access record: ${model}, ${id}`);
        }

        const entries = this._readAccessHistory();
        if (entries === null) {
            return;
        }
        const latestAccess = entries.reduce((latest, entry) => Math.max(latest, entry.lastAccessed), 0);
        const now = Math.max(Date.now(), latestAccess + 1);
        const existing = entries.find((entry) => entry.model === model && entry.id === recordId);
        if (existing) {
            existing.count = Math.min(Number.MAX_SAFE_INTEGER, existing.count + 1);
            existing.lastAccessed = now;
        } else {
            entries.push({ model, id: recordId, count: 1, lastAccessed: now });
        }

        const stored = {
            version: ACCESS_HISTORY_VERSION,
            entries: entries
                .sort((left, right) => right.lastAccessed - left.lastAccessed)
                .slice(0, ACCESS_HISTORY_LIMIT),
        };
        try {
            localStorage.setItem(this.accessHistoryStorageKey, JSON.stringify(stored));
            this.state.accessHistoryAvailable = true;
        } catch (error) {
            this._warnAccessHistoryUnavailable(error);
        }
    }

    async load(domain) {
        this.state.data = await this.orm.call(MODEL, "get_dashboard_data", [domain]);
        this.state.frequentlyAccessedError = false;
        this.state.frequentlyAccessed = await this._loadFrequentlyAccessed();
    }

    async _loadFrequentlyAccessed() {
        const history = this._readAccessHistory();
        this.state.hasSavedAccessHistory = Boolean(history && history.length);
        if (history === null || !history.length) {
            return [];
        }

        const requestIds = history.filter((entry) => entry.model === MODEL).map((entry) => entry.id);
        const actionIds = history.filter((entry) => entry.model === "project.task").map((entry) => entry.id);
        let requests;
        let actions;
        try {
            [requests, actions] = await Promise.all([
                requestIds.length
                    ? this.orm.searchRead(MODEL, [["id", "in", requestIds]], ["name", "title"], {
                        limit: ACCESS_HISTORY_LIMIT,
                    })
                    : [],
                actionIds.length
                    ? this.orm.searchRead("project.task", [
                        ["id", "in", actionIds],
                        ["change_id", "!=", false],
                        ["change_id.active", "=", true],
                    ], ["name", "change_id"], { limit: ACCESS_HISTORY_LIMIT })
                    : [],
            ]);
        } catch (error) {
            this.state.frequentlyAccessedError = true;
            this.notification.add(
                `Could not load Frequently Accessed records: ${error.message}`,
                { type: "warning" }
            );
            return [];
        }

        const accessByRecord = new Map(
            history.map((entry) => [`${entry.model}:${entry.id}`, entry])
        );
        return [
            ...requests.map((request) => {
                const access = accessByRecord.get(`${MODEL}:${request.id}`);
                return {
                    model: MODEL,
                    id: request.id,
                    type: "EC Request",
                    requestId: request.name || "",
                    name: request.title || request.name || "",
                    count: access.count,
                };
            }),
            ...actions.map((action) => {
                const access = accessByRecord.get(`project.task:${action.id}`);
                return {
                    model: "project.task",
                    id: action.id,
                    type: "Action",
                    requestId: action.change_id ? action.change_id[1] : "",
                    name: action.name,
                    count: access.count,
                };
            }),
        ];
    }

    get sortedFrequentlyAccessed() {
        const { field, direction } = this.state.accessSort;
        const multiplier = direction === "asc" ? 1 : -1;
        return [...this.state.frequentlyAccessed].sort((left, right) => {
            const comparison = field === "count"
                ? left.count - right.count
                : left.requestId.localeCompare(right.requestId, undefined, { numeric: true, sensitivity: "base" });
            return (comparison * multiplier) ||
                left.model.localeCompare(right.model) ||
                left.id - right.id;
        });
    }

    sortFrequentlyAccessed(field) {
        if (field !== "count" && field !== "requestId") {
            throw new Error(`Unsupported Frequently Accessed sort field: ${field}`);
        }
        if (this.state.accessSort.field === field) {
            this.state.accessSort.direction = this.state.accessSort.direction === "asc" ? "desc" : "asc";
        } else {
            this.state.accessSort = {
                field,
                direction: field === "count" ? "desc" : "asc",
            };
        }
    }

    accessSortIcon(field) {
        if (this.state.accessSort.field !== field) {
            return "fa-sort";
        }
        return this.state.accessSort.direction === "asc" ? "fa-sort-asc" : "fa-sort-desc";
    }

    openFrequentlyAccessed(record) {
        if (record.model === MODEL) {
            this.openRecord(MODEL, record.id);
        } else {
            this.openTask(record.id);
        }
    }

    countOf(list, key) {
        const item = (list || []).find((i) => i.key === key);
        return item ? item.count : 0;
    }

    labelOf(list, key) {
        const item = (list || []).find((i) => i.key === key);
        return item ? item.label : key;
    }

    percentOf(count, total) {
        return total ? Math.round((count / total) * 100) : 0;
    }

    openRequests(domain, name) {
        this.action.doAction({
            type: "ir.actions.act_window",
            name,
            res_model: MODEL,
            views: [
                [false, "list"],
                [false, "kanban"],
                [false, "form"],
            ],
            domain: [...this.props.domain, ...domain],
        });
    }

    async openTasksByState(stateKey) {
        await this.openTaskAction([["change_id", "!=", false], ["state", "=", stateKey]]);
    }

    async openOverdueTasks() {
        await this.openTaskAction([["change_id", "!=", false], ["is_overdue", "=", true]]);
    }

    async openTask(taskId) {
        this._trackRecordAccess("project.task", taskId);
        await this.openTaskAction(null, taskId);
    }

    async openTaskAction(domain, resId) {
        // Server builds the action using this addon's own Task views (same
        // ones the Actions/Tasks menu uses), same idea as openRequests below
        // but project.task has several competing default views (core
        // Project, project_sms, project_todo...) so it can't just rely on
        // `[false, "list"/"form"]` picking ours like engineering.change does.
        const action = await this.orm.call(MODEL, "get_ec_task_action", [], {
            domain,
            res_id: resId,
        });
        this.action.doAction(action);
    }

    openRecord(resModel, id) {
        if (resModel === MODEL) {
            this._trackRecordAccess(MODEL, id);
        }
        this.action.doAction({
            type: "ir.actions.act_window",
            res_model: resModel,
            res_id: id,
            views: [[false, "form"]],
            target: "current",
        });
    }
}

registry.category("views").add("engineering_change_dashboard", {
    type: "list",
    Controller: EngineeringChangeDashboard,
});
