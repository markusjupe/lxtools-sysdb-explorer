/*
 * lxtools sys db Explorer - iControl LX worker (v1.0.2)
 * Authored by Markus Jupe - for lab / debug use only
 *
 * Endpoint: /mgmt/shared/lxtools-sys-db-explorer
 *   GET    -> package info and Applications LX registration status
 *   POST   -> audit entry {name, oldValue, newValue, ts}; written to the
 *             restnoded log (/var/log/restnoded/restnoded.log)
 *   DELETE -> removes the Applications LX entry (run before UNINSTALL)
 *
 * On start the worker registers an iApps LX block so the UI appears under
 * iApps > Application Services > Applications LX. The block uses the noop
 * configuration processor and only links to the presentation page.
 *
 * The worker does NOT change sys db values itself. Changes are made by the
 * UI through /mgmt/tm/sys/db/<name> with the caller's own token and role.
 */
"use strict";

var VERSION = "1.0.2";
var MAX_LEN = 1024;
var BLOCK_NAME = "lxtools sys db Explorer";
var PRESENTATION = "https://localhost/iapps/lxtools-sys-db-explorer/index.html";
var NOOP_PROCESSOR = "https://localhost/mgmt/shared/iapp/processors/noop";

function LxtoolsSysDbExplorerWorker() {
    this.state = { blockId: null, blockError: null };
}

LxtoolsSysDbExplorerWorker.prototype.WORKER_URI_PATH = "shared/lxtools-sys-db-explorer";
LxtoolsSysDbExplorerWorker.prototype.isPublic = true;

/* ---------------------------- helpers ---------------------------- */
LxtoolsSysDbExplorerWorker.prototype.blocksUri = function (suffix) {
    var p = "/shared/iapp/blocks" + (suffix || "");
    if (this.restHelper && typeof this.restHelper.makeRestjavadUri === "function") {
        return this.restHelper.makeRestjavadUri(p);
    }
    return require("url").parse("http://localhost:8100/mgmt" + p);
};

LxtoolsSysDbExplorerWorker.prototype.op = function (uri, body) {
    var o = this.restOperationFactory.createRestOperationInstance().setUri(uri);
    if (typeof o.setIsSetBasicAuthHeader === "function") { o.setIsSetBasicAuthHeader(true); }
    if (typeof o.setIdentifiedDeviceRequest === "function") { o.setIdentifiedDeviceRequest(true); }
    if (typeof o.setReferer === "function" && this.getUri) { o.setReferer(this.getUri().href); }
    if (body !== undefined) { o.setContentType("application/json").setBody(body); }
    return o;
};

LxtoolsSysDbExplorerWorker.prototype.findBlocks = function () {
    var self = this;
    return this.restRequestSender.sendGet(this.op(this.blocksUri())).then(function (resp) {
        var b = resp.getBody() || {};
        return (b.items || []).filter(function (i) { return i.name === BLOCK_NAME; });
    });
};

LxtoolsSysDbExplorerWorker.prototype.registerBlock = function () {
    var self = this;
    return this.findBlocks().then(function (found) {
        if (found.length) {
            self.state.blockId = found[0].id;
            self.logger.info("[lxtools-sys-db-explorer] Applications LX entry exists: " + found[0].id);
            return null;
        }
        var block = {
            name: BLOCK_NAME,
            // UNBOUND, not BOUND: restnoded refuses to delete a BOUND block,
            // so a BOUND entry would survive UNINSTALL.
            state: "UNBOUND",
            configurationProcessorReference: { link: NOOP_PROCESSOR },
            presentationHtmlReference: { link: PRESENTATION },
            inputProperties: [],
            dataProperties: []
        };
        return self.restRequestSender.sendPost(self.op(self.blocksUri(), block)).then(function (resp) {
            var b = resp.getBody() || {};
            self.state.blockId = b.id || null;
            self.logger.info("[lxtools-sys-db-explorer] Applications LX entry registered: " + self.state.blockId);
        });
    }).then(null, function (err) {
        self.state.blockError = String(err && err.message ? err.message : err);
        self.logger.warning("[lxtools-sys-db-explorer] could not register Applications LX entry: " + self.state.blockError);
    });
};

/* --------------------------- lifecycle --------------------------- */
LxtoolsSysDbExplorerWorker.prototype.onStart = function (success) {
    this.logger.info("[lxtools-sys-db-explorer] worker started, version " + VERSION);
    success();
};

LxtoolsSysDbExplorerWorker.prototype.onStartCompleted = function (success) {
    var self = this;
    // give restjavad a moment after restnoded start, then register (non-blocking)
    setTimeout(function () { self.registerBlock(); }, 5000);
    success();
};

/* ---------------------------- handlers --------------------------- */
LxtoolsSysDbExplorerWorker.prototype.onGet = function (restOperation) {
    restOperation.setBody({
        name: "lxtools-sys-db-explorer",
        version: VERSION,
        audit: true,
        applicationsLx: { blockId: this.state.blockId, error: this.state.blockError }
    });
    this.completeRestOperation(restOperation);
};

function clean(v) {
    if (v === undefined || v === null) { return ""; }
    return String(v).replace(/[\r\n\t]/g, " ").substring(0, MAX_LEN);
}

LxtoolsSysDbExplorerWorker.prototype.onPost = function (restOperation) {
    var body = restOperation.getBody() || {};
    var name = clean(body.name);

    if (!/^[A-Za-z0-9._\-]{1,200}$/.test(name)) {
        restOperation.setStatusCode(400);
        restOperation.setBody({ code: 400, message: "invalid variable name" });
        this.completeRestOperation(restOperation);
        return;
    }

    var user = "unknown";
    try {
        if (restOperation.getAuthUsername) { user = restOperation.getAuthUsername() || user; }
        else if (restOperation.remoteSender) { user = restOperation.remoteSender; }
    } catch (e) { /* ignore */ }

    var entry = {
        ts: new Date().toISOString(),
        user: clean(user),
        name: name,
        oldValue: clean(body.oldValue),
        newValue: clean(body.newValue)
    };

    this.logger.info("[lxtools-sys-db-explorer][AUDIT] " + JSON.stringify(entry));
    restOperation.setBody({ code: 200, logged: entry });
    this.completeRestOperation(restOperation);
};

LxtoolsSysDbExplorerWorker.prototype.onDelete = function (restOperation) {
    var self = this;
    this.findBlocks().then(function (found) {
        var chain = Promise.resolve();
        found.forEach(function (b) {
            chain = chain.then(function () {
                return self.restRequestSender.sendDelete(self.op(self.blocksUri("/" + b.id)));
            });
        });
        return chain.then(function () { return found.length; });
    }).then(function (n) {
        self.state.blockId = null;
        self.logger.info("[lxtools-sys-db-explorer] removed " + n + " Applications LX entr(y/ies)");
        restOperation.setBody({ code: 200, removed: n });
        self.completeRestOperation(restOperation);
    }, function (err) {
        restOperation.setStatusCode(500);
        restOperation.setBody({ code: 500, message: String(err && err.message ? err.message : err) });
        self.completeRestOperation(restOperation);
    });
};

module.exports = LxtoolsSysDbExplorerWorker;
