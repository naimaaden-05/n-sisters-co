const sizes = ["52", "54", "56", "58", "60"];

function createProduct(price, description, soldOut = []) {
    return {
        price: price,
        description: description,
        sizes: sizes.map(size => ({
            label: size,
            status: soldOut.includes(size)
                ? "sold-out"
                : "available"
        }))
    };
}

window.NS_CATALOG = {
    products: {
        "0": createProduct(
            4000,
            "Chocolate Brown Abaya. Explore the two product photographs."
        ),

        "1": createProduct(
            6000,
            "Pink Reversible Abaya. Two looks in one reversible design.",
            ["54"]
        ),

        "2": createProduct(
            6000,
            "Forest Green Reversible Abaya. Two looks in one reversible design.",
            ["58"]
        ),

        "3": createProduct(
            4000,
            "Black Abaya. Explore the two product photographs."
        ),

        "4": createProduct(
            5500,
            "Teal Linen Abaya. Explore the two product photographs.",
            ["52"]
        ),

        "5": createProduct(
            6000,
            "Beige & Brown Reversible Abaya. Two looks in one reversible design.",
            ["52", "54", "56", "58", "60"]
        ),

        "6": createProduct(
            6000,
            "Ash Grey Reversible Abaya. Two looks in one reversible design."
        ),

        "7": createProduct(
            5500,
            "Beige Linen Abaya. Explore the two product photographs.",
            ["60"]
        ),

        "8": createProduct(
            6000,
            "Lilac & Grey Reversible Abaya. Two looks in one reversible design.",
            ["56"]
        )
    },

    settings: {
        size_guide: "",
        delivery: "",
        returns: "",
        demo_stock: "yes"
    }
};