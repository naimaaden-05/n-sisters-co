const $ = s => document.querySelector(s);

const products = [
    'Chocolate Brown',
    'Pink Reversible',
    'Forest Green Reversible',
    'Black',
    'Teal Linen',
    'Beige & Brown Reversible',
    'Ash Grey Reversible',
    'Beige Linen',
    'Lilac & Grey Reversible'
];

const colours = [
    '563524', 'cf9795', '394b47',
    '161615', '819fa8', 'cbb597',
    '969493', 'c7b9aa', '9886b4'
];

const catalog = window.NS_CATALOG || {
    products: {},
    settings: {}
};

const info = i => catalog.products[String(i)] || {
    price: null,
    description: '',
    sizes: []
};

const name = i => products[i] + ' Abaya';

const path = (i, n) =>
    'static/images/' +
    products[i].toLowerCase()
        .replace(' & ', ' ')
        .replaceAll(' ', '-') +
    '-abaya-' + n +
    (i === 5 && n === 2 ? '.jpg' : '.webp');

function photo(i, n = 1) {
    const im = document.createElement('img');
    im.draggable = false;
    im.alt = name(i) + ', view ' + n;
    im.src = path(i, n);
    return im;
}

const money = p => new Intl.NumberFormat('en-GB', {
    style: 'currency',
    currency: 'GBP'
}).format(p / 100);

const price = i => info(i).price == null
    ? 'Enquire for price'
    : money(info(i).price);

const soldOut = i =>
    info(i).sizes.length > 0 &&
    info(i).sizes.every(s => s.status === 'sold-out');

const sizeStatus = (i, label) =>
    info(i).sizes.find(s => s.label === label)?.status;

const orderable = (i, size) =>
    sizeStatus(i, size) === 'available' ||
    sizeStatus(i, size) === 'enquire';

const status = i => soldOut(i)
    ? 'Sold out'
    : info(i).sizes.some(s => s.status === 'available')
        ? 'Available'
        : 'Enquire for availability';

const stage = $('#stage');
const dialog = $('dialog');
const panel = $('#panel');
const count = products.length;

const wrap = i => ((i % count) + count) % count;

let current = 0;
let start = null;
let suppress = 0;

let state = {
    bag: [],
    wish: []
};

// Restore saved shopping bag and wishlist

try {
    const saved = JSON.parse(localStorage.getItem('ns-v2'));

    if (saved) {
        state.bag = Array.isArray(saved.bag)
            ? saved.bag.filter(x =>
                Number.isInteger(x.i) &&
                x.i >= 0 &&
                x.i < count &&
                typeof x.size === 'string'
            ).slice(0, 100)
            : [];

        state.wish = Array.isArray(saved.wish)
            ? [...new Set(saved.wish.filter(x =>
                Number.isInteger(x) &&
                x >= 0 &&
                x < count
            ))]
            : [];
    }
} catch {}

function node(tag, text, cls) {
    const n = document.createElement(tag);

    if (text != null) n.textContent = text;
    if (cls) n.className = cls;

    return n;
}

const cards = [];
const hearts = [];

function sync() {
    $('#bag').textContent = 'Bag (' + state.bag.length + ')';
    $('#wish').textContent = state.wish.length ? '♥' : '♡';

    hearts.forEach((b, i) => {
        const saved = state.wish.includes(i);

        b.textContent = saved ? '♥' : '♡';
        b.setAttribute('aria-pressed', saved);

        b.setAttribute(
            'aria-label',
            (saved ? 'Remove ' : 'Save ') +
            name(i) +
            (saved ? ' from wishlist' : ' to wishlist')
        );
    });

    try {
        localStorage.setItem('ns-v2', JSON.stringify(state));
    } catch {}
}

function toggleWish(i) {
    state.wish = state.wish.includes(i)
        ? state.wish.filter(j => j !== i)
        : [...state.wish, i];

    sync();
}

// 3D Colour Palette

function select(i) {
    current = wrap(i);

    Array.from(stage.children).forEach((b, j) => {
        const half = Math.floor(count / 2);
        const d = wrap(j - current + half) - half;

        b.style.setProperty('--i', d);
        b.style.setProperty('--a', Math.abs(d));
        b.style.zIndex = 4 - Math.abs(d);
        b.style.opacity = Math.abs(d) > 2 ? 0 : 1;
        b.inert = Math.abs(d) > 2;

        $('#dots').children[j].setAttribute(
            'aria-pressed',
            j === current
        );
    });

    $('#nameplate').textContent = name(current);

    $('#palette-price').textContent =
        price(current) +
        (soldOut(current) ? ' · Sold out' : '');
}

// Product Collection

products.forEach((p, i) => {
    const b = node('button');
    const dot = node('button');

    b.append(photo(i));
    b.onclick = () => current === i ? detail(i) : select(i);
    stage.append(b);

    dot.style.background = '#' + colours[i];
    dot.setAttribute('aria-label', p);
    dot.onclick = () => select(i);
    $('#dots').append(dot);

    const card = node('article', null, 'product-card');
    const btn = node('button');
    const im = photo(i);

    im.loading = 'lazy';

    btn.append(
        im,
        node('span', name(i)),
        node('span', price(i), 'product-price'),
        node(
            'span',
            status(i),
            'product-status' +
            (soldOut(i) ? ' sold-out-text' : '')
        )
    );

    btn.onclick = () => detail(i);
    card.append(btn);

    const heart = node('button', '♡', 'heart');
    heart.onclick = () => toggleWish(i);

    card.append(heart);
    hearts.push(heart);
    cards.push(card);
});

// Search and Filters

function filter() {
    const q = $('#search').value.trim().toLowerCase();
    const f = $('#filter').value;
    const sort = $('#sort').value;
    const size = $('#size-filter').value;
    const available = $('#available-only').checked;

    let indices = products.map((_, i) => i).filter(i =>
        name(i).toLowerCase().includes(q) &&
        (
            f === 'all' ||
            (f === 'reversible' && products[i].includes('Reversible')) ||
            (f === 'linen' && products[i].includes('Linen')) ||
            (f === 'other' && !/Reversible|Linen/.test(products[i]))
        ) &&
        (!available || !soldOut(i)) &&
        (
            size === 'all' ||
            (
                sizeStatus(i, size) !== undefined &&
                (!available || orderable(i, size))
            )
        )
    );

    if (sort !== 'default') {
        indices.sort((a, b) => {
            const x = info(a).price;
            const y = info(b).price;

            if (x == null) return y == null ? 0 : 1;
            if (y == null) return -1;

            return sort === 'low' ? x - y : y - x;
        });
    }

    $('#grid').replaceChildren(
        ...indices.map(i => cards[i])
    );

    $('#results').textContent = indices.length
        ? indices.length + ' ' +
          (indices.length === 1 ? 'piece' : 'pieces')
        : 'No matching pieces. Try another search.';
}

$('#search').oninput = filter;

for (const id of [
    'filter',
    'sort',
    'size-filter',
    'available-only'
]) {
    $('#' + id).onchange = filter;
}

$('#clear-filters').onclick = () => {
    $('#search').value = '';
    $('#filter').value = 'all';
    $('#size-filter').value = 'all';
    $('#sort').value = 'default';
    $('#available-only').checked = false;

    filter();
};

// Carousel Navigation

$('#prev').onclick = () => select(current - 1);
$('#next').onclick = () => select(current + 1);
$('#nameplate').onclick = () => detail(current);

stage.onpointerdown = e => {
    start = e.clientX;
};

stage.onpointercancel = () => start = null;

stage.onpointerup = e => {
    if (start != null && Math.abs(e.clientX - start) > 35) {
        select(current + Math.sign(start - e.clientX));
        suppress = performance.now() + 350;
    }

    start = null;
};

stage.addEventListener('click', e => {
    if (e.detail && performance.now() < suppress) {
        e.stopPropagation();
    }
}, true);

stage.addEventListener('keydown', e => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();

        select(current + (e.key === 'ArrowRight' ? 1 : -1));
        stage.children[current].focus();
    }
});

// Product Dialog

function show(title) {
    panel.replaceChildren(node('h2', title));
    panel.firstChild.id = 'heading';

    if (!dialog.open) dialog.showModal();

    dialog.scrollTop = 0;
}

function action(label, fn, solid = false) {
    const b = node('button', label, solid ? 'solid' : '');

    b.onclick = fn;
    panel.append(b);

    return b;
}

function paragraph(t, cls) {
    const p = node('p', t, cls);
    panel.append(p);
    return p;
}

// Quantity Selection

function quantityControl(initial, onChange, max = 10) {
    let value = initial;

    const row = node('div', null, 'quantity');
    const minus = node('button', '−');
    const plus = node('button', '+');
    const out = node('span', String(value));

    minus.setAttribute('aria-label', 'Decrease quantity');
    plus.setAttribute('aria-label', 'Increase quantity');
    out.setAttribute('aria-live', 'polite');

    function adjust(delta) {
        const next = value + delta;

        if (next < 1 || next > max) return;

        value = next;
        out.textContent = String(value);

        minus.disabled = value === 1;
        plus.disabled = value >= max;

        onChange(value);
    }

    minus.onclick = () => adjust(-1);
    plus.onclick = () => adjust(1);

    minus.disabled = value === 1;
    plus.disabled = value >= max;

    row.append(minus, out, plus);

    return row;
}

// Product Details and Size Selection

function detail(i) {
    show(name(i));

    let im = photo(i);
    panel.append(im);

    const gallery = node('div', null, 'gallery-controls');

    const views = [1, 2].map(n => {
        const b = node('button', 'View ' + n);

        b.setAttribute('aria-pressed', n === 1);

        b.onclick = () => {
            const next = photo(i, n);

            im.replaceWith(next);
            im = next;

            views.forEach((v, j) =>
                v.setAttribute('aria-pressed', j === n - 1)
            );
        };

        gallery.append(b);
        return b;
    });

    panel.append(gallery);

    paragraph(
        price(i) + ' · ' + status(i),
        soldOut(i) ? 'sold-out-text' : ''
    );

    paragraph(info(i).description);

    if (catalog.settings.demo_stock === 'yes') {
        paragraph(
            'Example availability for the portfolio version.',
            'bag-note'
        );
    }

    let selected = '';
    let qty = 1;

    const sizes = info(i).sizes;

    if (sizes.length) {
        const label = paragraph('Select size');
        const sizeRow = node('div', null, 'size-row');

        sizeRow.setAttribute('aria-label', 'Available sizes');

        const buttons = sizes.map(s => {
            const b = node('button', s.label);

            b.disabled = s.status === 'sold-out';

            b.setAttribute(
                'aria-label',
                'Size ' + s.label + ' — ' + s.status
            );

            b.setAttribute('aria-pressed', false);

            b.onclick = () => {
                selected = s.label;

                buttons.forEach(v =>
                    v.setAttribute('aria-pressed', v === b)
                );

                label.textContent = 'Size ' + s.label +
                    (s.status === 'enquire'
                        ? ' · Enquire for availability'
                        : '');

                add.disabled = false;
            };

            sizeRow.append(b);
            return b;
        });

        panel.append(sizeRow);

        if (soldOut(i)) {
            paragraph(
                'All sizes are currently marked sold out.',
                'sold-out-text'
            );
        }
    } else {
        paragraph('Contact us for sizing and availability.');
    }

    action('Size guide', () => {
        show('Size guide');

        paragraph(
            catalog.settings.size_guide ||
            'Size options: 52, 54, 56, 58 and 60. Please contact us on Instagram for confirmed garment measurements and fit advice.'
        );

        action('Back to ' + name(i), () => detail(i), true);
    });

    if (!soldOut(i)) {
        paragraph('Quantity');
        panel.append(quantityControl(1, n => qty = n));
    }

    const add = action(
        soldOut(i) ? 'Sold out' : 'Add to enquiry bag',
        () => {
            if (!orderable(i, selected)) return;

            for (let n = 0; n < qty && state.bag.length < 100; n++) {
                state.bag.push({ i, size: selected });
            }

            sync();
            list('bag');
        },
        true
    );

    add.disabled = true;

    const wishButton = action(
        state.wish.includes(i)
            ? '♥ Remove from wishlist'
            : '♡ Save to wishlist',
        () => {
            toggleWish(i);

            wishButton.textContent = state.wish.includes(i)
                ? '♥ Remove from wishlist'
                : '♡ Save to wishlist';
        }
    );
}

// Shopping Bag

function groupBag() {
    const groups = new Map();

    for (const item of state.bag) {
        const key = JSON.stringify([item.i, item.size]);

        if (!groups.has(key)) {
            groups.set(key, { ...item, qty: 0 });
        }

        groups.get(key).qty++;
    }

    return [...groups.values()];
}

function enquiryText() {
    return 'Hi N Sisters & Co! I would like to enquire about:\n' +
        groupBag().map(x =>
            '- ' + name(x.i) +
            ' | Size ' + x.size +
            ' | Quantity ' + x.qty +
            (info(x.i).price == null
                ? ''
                : ' | ' + price(x.i) + ' each')
        ).join('\n') +
        '\nPlease confirm availability, total cost and delivery. Thank you!';
}

function updateQty(x, qty) {
    state.bag = state.bag.filter(
        y => y.i !== x.i || y.size !== x.size
    );

    for (let n = 0; n < qty && state.bag.length < 100; n++) {
        state.bag.push({
            i: x.i,
            size: x.size
        });
    }

    sync();
}

function list(k) {
    show(k === 'bag' ? 'Your bag' : 'Wishlist');

    if (!state[k].length) {
        paragraph('No pieces yet.');
    }

    const rows = k === 'wish'
        ? state.wish.map(i => ({ i }))
        : groupBag();

    for (const x of rows) {
        const row = node('div', null, 'bag-row');
        const im = photo(x.i);
        const body = node('div');
        const title = node('button', name(x.i), 'item-title');
        const remove = node('button', 'Remove', 'remove');

        title.onclick = () => detail(x.i);

        row.append(im, body);

        body.append(
            title,
            node(
                'p',
                price(x.i) +
                (k === 'bag' ? ' · Size ' + x.size : '')
            )
        );

        if (k === 'bag') {
            if (!orderable(x.i, x.size)) {
                body.append(node(
                    'p',
                    'This size is no longer available. Remove to continue.',
                    'sold-out-text'
                ));
            }

            body.append(quantityControl(
                x.qty,
                n => {
                    updateQty(x, n);
                    list(k);
                },
                Math.max(10, x.qty)
            ));

            remove.onclick = () => {
                updateQty(x, 0);
                list(k);
            };
        } else {
            body.append(node('p', status(x.i)));

            remove.onclick = () => {
                toggleWish(x.i);
                list(k);
            };
        }

        body.append(remove);
        panel.append(row);
    }

    if (k === 'bag' && state.bag.length) {
        const known = state.bag.every(
            x => info(x.i).price != null
        );

        paragraph(
            known
                ? 'Estimated items total: ' +
                  money(state.bag.reduce(
                      (a, x) => a + info(x.i).price, 0
                  )) +
                  ' (delivery not included)'
                : 'Final price confirmed by Instagram.'
        );

        const valid = state.bag.every(
            x => orderable(x.i, x.size)
        );

        const checkout = action(
            'Continue to order enquiry',
            () => enquire(),
            true
        );

        checkout.disabled = !valid;

        if (!valid) {
            paragraph('Remove unavailable sizes before continuing.');
        }

        if (catalog.settings.demo_stock === 'yes') {
            paragraph(
                'Example availability only; confirm stock before ordering.',
                'bag-note'
            );
        }
    }

    action('Continue browsing', () => dialog.close());
}

// Instagram Order Enquiry

function enquire() {
    if (
        !state.bag.length ||
        !state.bag.every(x => orderable(x.i, x.size))
    ) return;

    show('Review your enquiry');

    paragraph(
        'Copy your order details, then send them to us on Instagram. No payment is taken and stock is not reserved.'
    );

    if (catalog.settings.demo_stock === 'yes') {
        paragraph(
            'Availability shown on this portfolio version is illustrative.',
            'bag-note'
        );
    }

    const text = node('textarea', null, 'order-text');

    text.value = enquiryText();
    text.readOnly = true;

    text.setAttribute('aria-label', 'Order enquiry message');
    panel.append(text);

    action('Copy enquiry', async e => {
        try {
            await navigator.clipboard.writeText(text.value);
            e.target.textContent = 'Copied';
        } catch {
            text.select();
            e.target.textContent = 'Select and copy the enquiry above';
        }
    });

    const link = node('a', 'Open Instagram', 'solid');

    link.href = 'https://www.instagram.com/nsistersco/';
    link.target = '_blank';
    link.rel = 'noopener';

    panel.append(link);

    action('Back to bag', () => list('bag'));
}

$('#bag').onclick = () => list('bag');
$('#wish').onclick = () => list('wish');

// Customer Information

for (const [id, key] of [
    ['size-guide', 'size_guide'],
    ['delivery', 'delivery'],
    ['returns', 'returns']
]) {
    $('#' + id).textContent = catalog.settings[key] ||
        (key === 'size_guide'
            ? 'Size options: 52, 54, 56, 58 and 60. Contact us for confirmed garment measurements.'
            : 'Please contact us on Instagram to confirm.');
}

if (catalog.settings.demo_stock === 'yes') {
    $('#stock-notice').hidden = false;

    $('#stock-notice').textContent =
        'Portfolio edition: stock availability is illustrative. Please confirm availability before ordering.';
}

// Initialise Website

select(0);
filter();
sync();