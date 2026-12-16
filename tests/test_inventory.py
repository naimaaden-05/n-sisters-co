import unittest
import tempfile
import json
from pathlib import Path
import inventory


class InventoryTests(unittest.TestCase):

    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()

        self.db = inventory.connect(
            Path(self.tmp.name) / "test.sqlite3"
        )

    def tearDown(self):
        self.db.close()
        self.tmp.cleanup()

    def test_sizes(self):
        self.assertEqual(
            inventory.parse_sizes("52:3\n54:0\n56:"),
            [
                {"label": "52", "stock": 3},
                {"label": "54", "stock": 0},
                {"label": "56", "stock": None}
            ]
        )

        with self.assertRaises(ValueError):
            inventory.parse_sizes("52:-1")

        with self.assertRaises(ValueError):
            inventory.parse_sizes("52:1\n52:2")

    def test_price(self):
        self.assertEqual(
            inventory.parse_price("55.00"),
            5500
        )

        self.assertIsNone(inventory.parse_price(""))

        for bad in ("-1", "3.1415", "NaN", "Infinity"):
            with self.assertRaises(ValueError):
                inventory.parse_price(bad)

    def test_save_and_export(self):
        inventory.save(self.db, {
            "price0": ["29.99"],
            "sizes0": ["52:7\n54:0\n56:"],
            "desc0": ["Example"],
            "delivery": ["Example only"]
        })

        output = Path(self.tmp.name) / "catalog.js"

        inventory.export(self.db, output)

        data = json.loads(
            output.read_text()
            .removeprefix("window.NS_CATALOG = ")
            .strip()
            .removesuffix(";")
        )

        self.assertEqual(len(data["products"]), 9)

        self.assertEqual(
            data["products"]["0"]["price"],
            2999
        )

        self.assertEqual(
            data["products"]["0"]["sizes"],
            [
                {"label": "52", "status": "available"},
                {"label": "54", "status": "sold-out"},
                {"label": "56", "status": "enquire"}
            ]
        )

        self.assertNotIn('"stock"', output.read_text())

    def test_rollback(self):
        with self.assertRaises(ValueError):
            inventory.save(self.db, {
                "price0": ["20"],
                "price1": ["-1"]
            })

        price = self.db.execute(
            "SELECT price_pence FROM products WHERE id=0"
        ).fetchone()[0]

        self.assertEqual(price, 4000)

    def test_default_prices(self):
        rows = list(
            self.db.execute(
                "SELECT * FROM products ORDER BY id"
            )
        )

        self.assertEqual(
            [r["price_pence"] for r in rows],
            [4000, 6000, 6000, 4000, 5500,
             6000, 6000, 5500, 6000]
        )

    def test_sold_out_product(self):
        self.assertTrue(
            all(
                s["stock"] == 0
                for s in inventory.demo_sizes(5)
            )
        )

    def test_images(self):
        for i, name in enumerate(inventory.NAMES):
            slug = name.lower().replace(" & ", " ").replace(" ", "-")

            for n in (1, 2):
                ext = "jpg" if i == 5 and n == 2 else "webp"

                image = (
                    inventory.ROOT / "static" / "images"
                    / f"{slug}-abaya-{n}.{ext}"
                )

                self.assertTrue(image.is_file())


if __name__ == "__main__":
    unittest.main()
