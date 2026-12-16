import json
import sqlite3
import secrets
import html
from pathlib import Path
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs
from decimal import Decimal, InvalidOperation

ROOT = Path(__file__).resolve().parent
DB = ROOT / "inventory.sqlite3"
DATA = ROOT / "static" / "catalog.js"
TOKEN = secrets.token_urlsafe(32)

NAMES = [
    "Chocolate Brown",
    "Pink Reversible",
    "Forest Green Reversible",
    "Black",
    "Teal Linen",
    "Beige & Brown Reversible",
    "Ash Grey Reversible",
    "Beige Linen",
    "Lilac & Grey Reversible"
]

DEFAULT_SIZES = ["52", "54", "56", "58", "60"]

DEMO_SOLD_OUT = {
    1: {"54"},
    2: {"58"},
    4: {"52"},
    5: set(DEFAULT_SIZES),
    7: {"60"},
    8: {"56"}
}


def demo_sizes(i):
    return [
        {
            "label": label,
            "stock": 0 if label in DEMO_SOLD_OUT.get(i, set()) else 3
        }
        for label in DEFAULT_SIZES
    ]


def default_price(name):
    if "Linen" in name:
        return 5500

    if "Reversible" in name:
        return 6000

    return 4000


def connect(path=DB):
    c = sqlite3.connect(path)
    c.row_factory = sqlite3.Row

    c.execute("""
        CREATE TABLE IF NOT EXISTS products (
            id INTEGER PRIMARY KEY,
            name TEXT NOT NULL,
            price_pence INTEGER,
            description TEXT NOT NULL,
            sizes TEXT NOT NULL DEFAULT '[]'
        )
    """)

    c.execute("""
        CREATE TABLE IF NOT EXISTS settings (
            key TEXT PRIMARY KEY,
            value TEXT NOT NULL
        )
    """)

    for i, name in enumerate(NAMES):
        description = f"{name} Abaya. "

        if "Reversible" in name:
            description += "Two looks in one reversible design."
        else:
            description += "Explore the two product photographs."

        c.execute(
            "INSERT OR IGNORE INTO products VALUES (?, ?, ?, ?, ?)",
            (
                i,
                name,
                default_price(name),
                description,
                json.dumps(demo_sizes(i))
            )
        )

    for key in ("size_guide", "delivery", "returns"):
        c.execute(
            "INSERT OR IGNORE INTO settings VALUES (?, ?)",
            (key, "")
        )

    c.execute(
        "INSERT OR IGNORE INTO settings VALUES (?, ?)",
        ("demo_stock", "yes")
    )

    c.commit()
    return c


def export(c, destination=DATA):
    products = {}

    for row in c.execute("SELECT * FROM products ORDER BY id"):
        sizes = json.loads(row["sizes"])

        products[str(row["id"])] = {
            "price": row["price_pence"],
            "description": row["description"],
            "sizes": [
                {
                    "label": s["label"],
                    "status": (
                        "enquire" if s["stock"] is None
                        else "available" if s["stock"] > 0
                        else "sold-out"
                    )
                }
                for s in sizes
            ]
        }

    settings = dict(
        c.execute("SELECT key, value FROM settings").fetchall()
    )

    content = "window.NS_CATALOG = " + json.dumps({
        "products": products,
        "settings": settings
    }, ensure_ascii=True) + ";\n"

    temp = destination.with_suffix(".tmp")
    temp.write_text(content, encoding="utf-8")
    temp.replace(destination)


def parse_sizes(text):
    result = []
    seen = set()

    for line in text.splitlines():
        if not line.strip():
            continue

        label, sep, stock = line.partition(":")
        label = label.strip()
        stock = stock.strip()

        if not label or label in seen or len(label) > 30:
            raise ValueError("Size labels must be unique.")

        count = int(stock) if stock else None

        if count is not None and count < 0:
            raise ValueError("Stock cannot be negative.")

        result.append({
            "label": label,
            "stock": count
        })

        seen.add(label)

    return result


def parse_price(s):
    if not s.strip():
        return None

    try:
        val = Decimal(s)
    except InvalidOperation:
        raise ValueError("Enter a valid price in pounds.")

    if (
        not val.is_finite()
        or val < 0
        or val > 100000
        or val * 100 != (val * 100).to_integral_value()
    ):
        raise ValueError("Use a valid price with two decimal places.")

    return int(val * 100)


def save(c, form):
    with c:
        for i in range(len(NAMES)):
            price = parse_price(form.get(f"price{i}", [""])[0])
            sizes = parse_sizes(form.get(f"sizes{i}", [""])[0])
            description = form.get(f"desc{i}", [""])[0].strip()

            c.execute(
                """
                UPDATE products
                SET price_pence=?, sizes=?, description=?
                WHERE id=?
                """,
                (price, json.dumps(sizes), description, i)
            )

        c.execute(
            "UPDATE settings SET value=? WHERE key='demo_stock'",
            ("yes" if form.get("demo_stock", [""])[0] == "yes" else "no",)
        )

        for key in ("size_guide", "delivery", "returns"):
            c.execute(
                "UPDATE settings SET value=? WHERE key=?",
                (form.get(key, [""])[0].strip(), key)
            )


def page(c, notice=""):
    esc = html.escape
    rows = []
    total = 0
    sold_out = 0
    unknown = 0

    for row in c.execute("SELECT * FROM products ORDER BY id"):
        i = row["id"]

        price = (
            "" if row["price_pence"] is None
            else f'{row["price_pence"] / 100:.2f}'
        )

        sizes_data = json.loads(row["sizes"])

        for entry in sizes_data:
            if entry["stock"] is None:
                unknown += 1
            elif entry["stock"] == 0:
                sold_out += 1
            else:
                total += entry["stock"]

        sizes = "\n".join(
            s["label"] + ":" +
            ("" if s["stock"] is None else str(s["stock"]))
            for s in sizes_data
        )

        rows.append(f"""
            <fieldset>
                <legend>{esc(row["name"])} Abaya</legend>

                <label>Price (£)
                    <input name="price{i}" type="number"
                           min="0" step=".01" value="{price}">
                </label>

                <label>Description
                    <textarea name="desc{i}">{esc(row["description"])}</textarea>
                </label>

                <label>Sizes and stock
                    <textarea name="sizes{i}">{esc(sizes)}</textarea>
                </label>

                <small>Example: 52:3 means three available.
                54:0 means sold out. Blank quantity means enquire.</small>
            </fieldset>
        """)

    settings = dict(
        c.execute("SELECT key, value FROM settings").fetchall()
    )

    policies = "".join(
        f'<label>{k.replace("_", " ").title()}'
        f'<textarea name="{k}">{esc(v)}</textarea></label>'
        for k, v in settings.items()
        if k != "demo_stock"
    )

    checked = "checked" if settings.get("demo_stock") == "yes" else ""

    return f"""
    <!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <title>N Sisters & Co | Inventory</title>

        <style>
            * {{ box-sizing: border-box; }}

            body {{
                max-width: 1000px;
                margin: 36px auto;
                padding: 0 20px;
                background: #faf7f1;
                color: #31241d;
                font: 16px system-ui;
            }}

            h1, legend {{ font-family: Georgia; }}

            fieldset {{
                background: white;
                border: 1px solid #b7a89c;
                padding: 18px;
                margin-bottom: 16px;
            }}

            label {{
                display: block;
                margin: 12px 0;
            }}

            input, textarea {{
                display: block;
                width: 100%;
                padding: 10px;
                font: inherit;
                border: 1px solid #a99c93;
                border-radius: 4px;
            }}

            textarea {{ min-height: 100px; }}

            button {{
                padding: 16px;
                background: #31241d;
                color: white;
                border: 0;
                font: inherit;
                cursor: pointer;
                width: 100%;
            }}

            .notice {{ color: #306147; }}

            @media (min-width: 700px) {{
                .products {{
                    display: grid;
                    grid-template-columns: 1fr 1fr;
                    gap: 12px;
                }}
            }}
        </style>
    </head>

    <body>
        <h1>N Sisters &amp; Co — Inventory</h1>

        <p>Private inventory management dashboard.</p>

        <p class="notice">{esc(notice)}</p>

        <p>
            <strong>{total}</strong> units recorded |
            <strong>{sold_out}</strong> sold-out variants |
            <strong>{unknown}</strong> unknown variants
        </p>

        <form method="post">
            <input type="hidden" name="token" value="{TOKEN}">

            <div class="products">
                {"".join(rows)}
            </div>

            <fieldset>
                <legend>Customer Information</legend>
                {policies}

                <label>
                    <input type="checkbox"
                           style="width:auto;display:inline"
                           name="demo_stock"
                           value="yes"
                           {checked}>
                    Using example stock data
                </label>
            </fieldset>

            <button>Save inventory and catalogue</button>
        </form>
    </body>
    </html>
    """


class Handler(BaseHTTPRequestHandler):

    def respond(self, message="", status=200):
        with connect() as c:
            body = page(c, message).encode()

        self.send_response(status)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path != "/":
            self.send_error(404)
            return

        self.respond()

    def do_POST(self):
        if self.path != "/":
            self.send_error(404)
            return

        length = int(self.headers.get("Content-Length", "0"))

        if length > 100000:
            self.send_error(413)
            return

        form = parse_qs(
            self.rfile.read(length).decode(),
            keep_blank_values=True
        )

        if not secrets.compare_digest(
            form.get("token", [""])[0],
            TOKEN
        ):
            self.send_error(403)
            return

        try:
            with connect() as c:
                save(c, form)
                export(c)

            self.respond("Inventory saved successfully.")

        except (ValueError, InvalidOperation) as e:
            self.respond(str(e), 400)


if __name__ == "__main__":
    with connect() as c:
        if not DATA.exists():
            export(c)

    print("Private inventory: http://127.0.0.1:5019")

    ThreadingHTTPServer(
        ("127.0.0.1", 5019),
        Handler
    ).serve_forever()
