const fs = require("node:fs");
const vm = require("node:vm");
const assert = require("node:assert/strict");
const path = require("node:path");

class Element {
    constructor(tag) {
        this.tag = tag;
        this.children = [];
        this.attrs = {};
        this.style = { setProperty() {} };
        this.value = "";
        this.checked = false;
        this.disabled = false;
        this.textContent = "";
    }

    append(...els) {
        for (const el of els) {
            el.parent = this;
            this.children.push(el);
        }
    }

    replaceChildren(...els) {
        this.children = [];
        this.append(...els);
    }

    replaceWith(el) {
        const i = this.parent.children.indexOf(this);
        el.parent = this.parent;
        this.parent.children[i] = el;
    }

    setAttribute(k, v) {
        this.attrs[k] = String(v);
    }

    addEventListener() {}

    get firstChild() {
        return this.children[0];
    }

    showModal() {
        this.open = true;
    }

    close() {
        this.open = false;
    }

    click() {
        if (!this.disabled) {
            this.onclick?.({ target: this });
        }
    }
}

const elements = {};
const store = {};

const document = {
    querySelector(s) {
        return elements[s] ?? (elements[s] = new Element(s));
    },

    createElement(tag) {
        return new Element(tag);
    }
};

for (const [id, value] of Object.entries({
    "#filter": "all",
    "#size-filter": "all",
    "#sort": "default"
})) {
    document.querySelector(id).value = value;
}

const ctx = {
    document,
    window: {},
    localStorage: {
        getItem(k) {
            return store[k];
        },
        setItem(k, v) {
            store[k] = v;
        }
    },
    performance: {
        now() {
            return 0;
        }
    },
    Intl
};

vm.createContext(ctx);

const root = path.resolve(__dirname, "..");

for (const f of ["catalog.js", "shop.js"]) {
    vm.runInContext(
        fs.readFileSync(path.join(root, "static", f), "utf8"),
        ctx
    );
}

const run = s => vm.runInContext(s, ctx);
const el = s => elements[s];

assert.equal(el("#grid").children.length, 9);
assert.equal(el("#stage").children.length, 9);

for (let i = 0; i < 9; i++) {
    for (let n = 1; n <= 2; n++) {
        assert(
            fs.existsSync(
                path.join(root, run(`path(${i},${n})`))
            )
        );
    }
}

el("#next").click();
assert.match(el("#nameplate").textContent, /Pink/);

el("#prev").click();
assert.match(el("#nameplate").textContent, /Chocolate/);

el("#filter").value = "reversible";
el("#filter").onchange();
assert.equal(el("#grid").children.length, 5);

el("#available-only").checked = true;
el("#available-only").onchange();
assert.equal(el("#grid").children.length, 4);

el("#clear-filters").click();
assert.equal(el("#grid").children.length, 9);

assert.equal(run("price(0)"), "£40.00");
assert.equal(run("price(4)"), "£55.00");
assert.equal(run("price(5)"), "£60.00");

run("detail(5)");

const sizes = el("#panel").children.find(
    x => x.className === "size-row"
);

assert(sizes.children.every(x => x.disabled));

console.log("Storefront tests passed.");
