/* ==========================================================================
   APP.JS - Customer Storefront Logic
   Communicates with Python FastAPI backend at http://127.0.0.1:8000
   ========================================================================== */

const API_BASE_URL = "http://127.0.0.1:8000";

let allProducts = [];
let cart = [];
let currentCategory = "All";
let currentProductInModal = null;
let activeCoupon = null;

// Recipe Kits Definition
const MEAL_KITS = {
    smoothie: [
        { id: 1, name: "Organic Fresh Crisp Apples", price: 3.99, image_url: "https://images.unsplash.com/photo-1560806887-1e4cd0b6cbd6?w=500" },
        { id: 7, name: "Greek Style Plain Yogurt", price: 3.49, image_url: "https://images.unsplash.com/photo-1488477181946-6428a0291777?w=500" },
        { id: 8, name: "Organic Baby Spinach Leaves", price: 2.99, image_url: "https://images.unsplash.com/photo-1576045057995-568f588f82fb?w=500" }
    ],
    toast: [
        { id: 3, name: "Artisanal Whole Wheat Sourdough Bread", price: 5.25, image_url: "https://images.unsplash.com/photo-1589367920969-ab8e050bbb04?w=500" },
        { id: 5, name: "Fresh Wild Salmon Fillet", price: 14.99, image_url: "https://images.unsplash.com/photo-1519708227418-c8fd9a32b7a2?w=500" },
        { id: 6, name: "Organic Hass Avocados Pack", price: 4.99, image_url: "https://images.unsplash.com/photo-1523049673857-eb18f1d7b578?w=500" }
    ]
};

// Initialize Application
document.addEventListener("DOMContentLoaded", () => {
    loadProductsFromBackend();
    updateCartBadge();
    startFlashSaleTimer();
});

/**
 * Fetch products from Python FastAPI backend: GET /api/products
 */
async function loadProductsFromBackend() {
    try {
        const response = await fetch(`${API_BASE_URL}/api/products`);
        if (!response.ok) throw new Error("Failed to load products");
        allProducts = await response.json();
        applyFilters();
        updateWishlistBadge();
    } catch (error) {
        console.error("FastAPI Storefront Error:", error);
        document.getElementById("product-grid").innerHTML = `
            <div style="grid-column: 1/-1; text-align:center; padding:3rem; color:#EF4444;">
                <h3>⚠️ Cannot Connect to FastAPI Backend Server</h3>
                <p>Ensure python backend/main.py is running on <strong>http://127.0.0.1:8000</strong></p>
            </div>
        `;
    }
}

/**
 * Render Product Grid
 */
function renderProductGrid(products) {
    const grid = document.getElementById("product-grid");
    const countBadge = document.getElementById("catalog-count-badge");
    countBadge.textContent = `${products.length} Items Available`;

    if (products.length === 0) {
        grid.innerHTML = `<div style="grid-column:1/-1; text-align:center; padding:3rem;">No grocery items found matching your criteria.</div>`;
        return;
    }

    grid.innerHTML = products.map(p => {
        const finalPrice = p.discount_percent > 0 
            ? (p.price * (1 - p.discount_percent / 100)).toFixed(2)
            : p.price.toFixed(2);

        return `
            <div class="product-card">
                ${p.discount_percent > 0 ? `<span class="badge-discount">-${p.discount_percent}% OFF</span>` : ''}
                ${p.is_organic ? `<span class="badge-organic-sm">🌱 Organic</span>` : ''}
                
                <img src="${p.image_url}" alt="${escapeHtml(p.name)}" class="product-img" onclick="openProductModal(${p.id})">
                
                <h3 class="product-title" onclick="openProductModal(${p.id})">${escapeHtml(p.name)}</h3>
                <div class="product-unit">${escapeHtml(p.unit)}</div>
                
                <div class="product-rating">
                    ⭐ <strong>${p.rating.toFixed(1)}</strong> (${p.review_count} reviews)
                </div>
                
                <div class="product-card-footer">
                    <div class="product-price-box">
                        <span class="price-main">$${finalPrice}</span>
                        ${p.discount_percent > 0 ? `<span class="price-strike">$${p.price.toFixed(2)}</span>` : ''}
                    </div>
                    
                    <div class="card-actions-group">
                        <button class="btn-like ${p.is_liked ? 'liked' : ''}" onclick="toggleLike(${p.id})">
                            ${p.is_liked ? '❤️' : '🤍'}
                        </button>
                        <button class="btn-add-cart" onclick="addToCart(${p.id})">➕ Add</button>
                    </div>
                </div>
            </div>
        `;
    }).join("");
}

/**
 * Toggle Wishlist Like Status via FastAPI: POST /api/products/{id}/like
 */
async function toggleLike(productId) {
    try {
        const response = await fetch(`${API_BASE_URL}/api/products/${productId}/like`, { method: "POST" });
        if (response.ok) {
            const updated = await response.json();
            const idx = allProducts.findIndex(p => p.id === productId);
            if (idx !== -1) allProducts[idx] = updated;
            applyFilters();
            updateWishlistBadge();
            showToast(updated.is_liked ? "❤️ Added to Liked Products!" : "Removed from Wishlist");
        }
    } catch (e) {
        console.error(e);
    }
}

/**
 * Cart Operations
 */
function addToCart(productId, qty = 1) {
    const product = allProducts.find(p => p.id === productId);
    if (!product) return;

    const existing = cart.find(item => item.id === productId);
    if (existing) {
        existing.quantity += qty;
    } else {
        const finalPrice = product.discount_percent > 0 
            ? product.price * (1 - product.discount_percent / 100)
            : product.price;

        cart.push({
            id: product.id,
            name: product.name,
            price: finalPrice,
            quantity: qty,
            image_url: product.image_url
        });
    }

    updateCartBadge();
    showToast(`🛒 Added "${product.name}" to Basket!`);
}

function updateCartBadge() {
    const totalCount = cart.reduce((sum, item) => sum + item.quantity, 0);
    document.getElementById("cart-count").textContent = totalCount;
    renderCartDrawer();
}

function renderCartDrawer() {
    const container = document.getElementById("cart-items-container");
    if (cart.length === 0) {
        container.innerHTML = `<div class="empty-cart-view" style="text-align:center; padding:3rem;">Your basket is currently empty.</div>`;
        updateCartTotals(0, 0);
        return;
    }

    container.innerHTML = cart.map(item => `
        <div class="cart-item-row">
            <img src="${item.image_url}" class="cart-item-img">
            <div class="cart-item-details">
                <strong>${escapeHtml(item.name)}</strong>
                <div style="color:#10B981; font-weight:700;">$${item.price.toFixed(2)}</div>
            </div>
            <div class="qty-stepper">
                <button onclick="changeCartQty(${item.id}, -1)">-</button>
                <span>${item.quantity}</span>
                <button onclick="changeCartQty(${item.id}, 1)">+</button>
            </div>
        </div>
    `).join("");

    const subtotal = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    let discount = 0;
    if (activeCoupon === "FRESH20") discount = subtotal * 0.20;
    if (activeCoupon === "GROCERY10") discount = Math.min(10, subtotal);

    updateCartTotals(subtotal, discount);
}

function changeCartQty(id, delta) {
    const item = cart.find(i => i.id === id);
    if (!item) return;
    item.quantity += delta;
    if (item.quantity <= 0) {
        cart = cart.filter(i => i.id !== id);
    }
    updateCartBadge();
}

function updateCartTotals(subtotal, discount) {
    const deliveryFee = subtotal > 35 || subtotal === 0 ? 0 : 3.99;
    const finalTotal = Math.max(0, subtotal - discount + deliveryFee);

    document.getElementById("cart-subtotal").textContent = `$${subtotal.toFixed(2)}`;
    document.getElementById("cart-discount").textContent = `-$${discount.toFixed(2)}`;
    document.getElementById("cart-delivery").textContent = deliveryFee === 0 ? "FREE" : `$${deliveryFee.toFixed(2)}`;
    document.getElementById("cart-total").textContent = `$${finalTotal.toFixed(2)}`;

    // Free shipping progress
    const remaining = Math.max(0, 35 - subtotal);
    const progressFill = document.getElementById("shipping-progress-fill");
    const progressText = document.getElementById("shipping-progress-text");

    if (subtotal >= 35) {
        progressFill.style.width = "100%";
        progressText.textContent = "🎉 You unlocked FREE Express Shipping!";
    } else {
        const pct = (subtotal / 35) * 100;
        progressFill.style.width = `${pct}%`;
        progressText.textContent = `Add $${remaining.toFixed(2)} more for FREE Express Shipping!`;
    }
}

function applyCoupon() {
    const code = document.getElementById("coupon-input").value.trim().toUpperCase();
    const msg = document.getElementById("coupon-msg");

    if (code === "FRESH20" || code === "GROCERY10") {
        activeCoupon = code;
        msg.textContent = `🎉 Coupon "${code}" Applied Successfully!`;
        msg.style.color = "#10B981";
        msg.classList.remove("hidden");
    } else {
        msg.textContent = "❌ Invalid Coupon Code. Try 'FRESH20'.";
        msg.style.color = "#EF4444";
        msg.classList.remove("hidden");
    }
    renderCartDrawer();
}

/**
 * Recipe 1-Click Bundles
 */
function addRecipeKit(kitKey) {
    const kit = MEAL_KITS[kitKey];
    if (!kit) return;
    kit.forEach(item => addToCart(item.id, 1));
    openCartDrawer();
    showToast("🍳 Recipe Kit ingredients added to basket!");
}

/**
 * Product Detail Modal & Reviews
 */
function openProductModal(id) {
    const p = allProducts.find(prod => prod.id === id);
    if (!p) return;
    currentProductInModal = p;

    document.getElementById("modal-img").src = p.image_url;
    document.getElementById("modal-title").textContent = p.name;
    document.getElementById("modal-category").textContent = p.category;
    document.getElementById("modal-price").textContent = `$${p.price.toFixed(2)}`;
    document.getElementById("modal-unit").textContent = `/ ${p.unit}`;
    document.getElementById("modal-desc").textContent = p.description;
    document.getElementById("modal-rating-val").textContent = p.rating.toFixed(1);
    document.getElementById("modal-reviews-count").textContent = `(${p.review_count} Customer Reviews)`;

    renderReviewsList(p.reviews);
    document.getElementById("product-modal").classList.remove("hidden");
}

function renderReviewsList(reviews) {
    const list = document.getElementById("reviews-list-container");
    if (!reviews || reviews.length === 0) {
        list.innerHTML = `<div style="color:#94A3B8; font-size:0.85rem; padding:10px 0;">No reviews yet. Be the first to review this product!</div>`;
        return;
    }

    list.innerHTML = reviews.map(r => `
        <div style="background:rgba(255,255,255,0.03); padding:10px; border-radius:8px; margin-bottom:8px; border:1px solid var(--border-color);">
            <div style="display:flex; justify-content:space-between;">
                <strong>${escapeHtml(r.user_name)}</strong>
                <span style="color:#F59E0B;">${'⭐'.repeat(Math.round(r.rating))}</span>
            </div>
            <p style="font-size:0.85rem; margin-top:4px;">${escapeHtml(r.comment)}</p>
            <small style="color:#94A3B8; font-size:0.7rem;">${r.date}</small>
        </div>
    `).join("");
}

async function submitCustomerReview(event) {
    event.preventDefault();
    if (!currentProductInModal) return;

    const payload = {
        user_name: document.getElementById("review-user").value,
        rating: parseFloat(document.getElementById("review-rating").value),
        comment: document.getElementById("review-comment").value
    };

    try {
        const response = await fetch(`${API_BASE_URL}/api/products/${currentProductInModal.id}/reviews`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
        });

        if (response.ok) {
            const updated = await response.json();
            currentProductInModal = updated;
            openProductModal(updated.id);
            loadProductsFromBackend();
            showToast("⭐ Review Submitted Successfully!");
            document.getElementById("add-review-form").reset();
        }
    } catch (e) {
        console.error(e);
    }
}

/**
 * Checkout & Order Submission to FastAPI backend
 */
function openCheckoutModal() {
    if (cart.length === 0) {
        alert("Your basket is empty!");
        return;
    }

    closeCartDrawer();
    const totalStr = document.getElementById("cart-total").textContent;
    document.getElementById("checkout-final-total").textContent = totalStr;
    document.getElementById("checkout-modal").classList.remove("hidden");
}

async function processOrderSubmit(event) {
    event.preventDefault();

    const subtotal = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    let discount = 0;
    if (activeCoupon === "FRESH20") discount = subtotal * 0.20;

    const checkoutPayload = {
        customer_name: document.getElementById("checkout-name").value,
        customer_email: document.getElementById("checkout-email").value,
        delivery_address: document.getElementById("checkout-address").value,
        delivery_slot: document.getElementById("checkout-slot").value,
        payment_method: document.getElementById("checkout-payment").value,
        items: cart.map(i => ({
            product_id: i.id,
            product_name: i.name,
            price: i.price,
            quantity: i.quantity,
            image_url: i.image_url
        })),
        subtotal: subtotal,
        discount_amount: discount,
        delivery_fee: subtotal > 35 ? 0 : 3.99,
        tax: subtotal * 0.08,
        total_price: parseFloat(document.getElementById("checkout-final-total").textContent.replace("$", ""))
    };

    try {
        const response = await fetch(`${API_BASE_URL}/api/checkout`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(checkoutPayload)
        });

        if (response.ok) {
            const order = await response.json();
            cart = [];
            updateCartBadge();
            closeCheckoutModal();

            // Display Live Tracking Modal
            document.getElementById("track-order-id").textContent = order.order_id;
            document.getElementById("track-items-summary").innerHTML = order.items.map(i => `
                <div style="display:flex; justify-content:space-between; margin-bottom:4px; font-size:0.85rem;">
                    <span>${i.quantity}x ${escapeHtml(i.product_name)}</span>
                    <strong>$${(i.price * i.quantity).toFixed(2)}</strong>
                </div>
            `).join("");
            document.getElementById("tracking-modal").classList.remove("hidden");
        }
    } catch (e) {
        alert("Failed to submit checkout.");
    }
}

/**
 * Purchased Items History Modal: GET /api/orders
 */
async function openPurchasedHistory() {
    try {
        const response = await fetch(`${API_BASE_URL}/api/orders`);
        if (response.ok) {
            const orders = await response.json();
            const container = document.getElementById("orders-list-container");

            if (orders.length === 0) {
                container.innerHTML = `<div style="text-align:center; padding:2rem;">No previous purchases found.</div>`;
            } else {
                container.innerHTML = orders.map(o => `
                    <div style="background:var(--bg-main); border:1px solid var(--border-color); border-radius:12px; padding:1.2rem; margin-bottom:1rem;">
                        <div style="display:flex; justify-content:space-between; margin-bottom:8px;">
                            <strong>Order #${o.order_id}</strong>
                            <span style="background:rgba(16,185,129,0.15); color:#10B981; padding:2px 8px; border-radius:4px; font-size:0.75rem; font-weight:700;">
                                ${o.status}
                            </span>
                        </div>
                        <div style="font-size:0.8rem; color:#94A3B8; margin-bottom:8px;">📅 ${o.order_date} • 📍 ${escapeHtml(o.delivery_address)}</div>
                        <div style="border-top:1px solid var(--border-color); padding-top:8px; margin-top:8px;">
                            ${o.items.map(i => `
                                <div style="display:flex; align-items:center; gap:8px; margin-bottom:6px;">
                                    <img src="${i.image_url}" style="width:30px; height:30px; border-radius:4px; object-fit:cover;">
                                    <span style="font-size:0.85rem;">${i.quantity}x ${escapeHtml(i.product_name)}</span>
                                </div>
                            `).join("")}
                        </div>
                        <div style="text-align:right; margin-top:8px;">
                            Total Paid: <strong style="color:#10B981; font-size:1.1rem;">$${o.total_price.toFixed(2)}</strong>
                        </div>
                    </div>
                `).join("");
            }

            document.getElementById("purchased-history-modal").classList.remove("hidden");
        }
    } catch (e) {
        console.error(e);
    }
}

/**
 * Filter & Sort Handlers
 */
function filterByCategory(category, btnElem) {
    currentCategory = category;
    document.querySelectorAll(".cat-pill").forEach(b => b.classList.remove("active"));
    if (btnElem) btnElem.classList.add("active");
    applyFilters();
}

function applyFilters() {
    let filtered = [...allProducts];

    if (currentCategory !== "All") {
        filtered = filtered.filter(p => p.category === currentCategory);
    }

    if (document.getElementById("filter-organic").checked) {
        filtered = filtered.filter(p => p.is_organic);
    }

    if (document.getElementById("filter-discount").checked) {
        filtered = filtered.filter(p => p.discount_percent > 0);
    }

    const sortType = document.getElementById("sort-select").value;
    if (sortType === "price-low") filtered.sort((a, b) => a.price - b.price);
    if (sortType === "price-high") filtered.sort((a, b) => b.price - a.price);
    if (sortType === "rating") filtered.sort((a, b) => b.rating - a.rating);

    renderProductGrid(filtered);
}

// Search Autocomplete
function handleSearchInput() {
    const query = document.getElementById("main-search").value.toLowerCase().trim();
    const dropdown = document.getElementById("autocomplete-results");

    if (!query) {
        dropdown.classList.add("hidden");
        return;
    }

    const matches = allProducts.filter(p => p.name.toLowerCase().includes(query) || p.category.toLowerCase().includes(query)).slice(0, 5);
    if (matches.length === 0) {
        dropdown.classList.add("hidden");
        return;
    }

    dropdown.innerHTML = matches.map(m => `
        <div class="autocomplete-item" onclick="selectAutocomplete(${m.id})">
            <img src="${m.image_url}" style="width:30px; height:30px; border-radius:4px; object-fit:cover;">
            <div>
                <strong>${escapeHtml(m.name)}</strong>
                <small style="display:block; color:#94A3B8;">$${m.price.toFixed(2)}</small>
            </div>
        </div>
    `).join("");
    dropdown.classList.remove("hidden");
}

function selectAutocomplete(id) {
    document.getElementById("autocomplete-results").classList.add("hidden");
    openProductModal(id);
}

// Helpers & Utilities
function updateWishlistBadge() {
    const count = allProducts.filter(p => p.is_liked).length;
    document.getElementById("wishlist-count").textContent = count;
}

function openWishlistDrawer() {
    const liked = allProducts.filter(p => p.is_liked);
    const container = document.getElementById("wishlist-items-container");
    if (liked.length === 0) {
        container.innerHTML = `<div style="text-align:center; padding:3rem;">No liked products yet. Click ❤️ on items to add them here!</div>`;
    } else {
        container.innerHTML = liked.map(p => `
            <div class="cart-item-row">
                <img src="${p.image_url}" class="cart-item-img">
                <div class="cart-item-details">
                    <strong>${escapeHtml(p.name)}</strong>
                    <div style="color:#10B981; font-weight:700;">$${p.price.toFixed(2)}</div>
                </div>
                <button class="btn-add-cart" onclick="addToCart(${p.id})">➕ Add</button>
            </div>
        `).join("");
    }
    document.getElementById("wishlist-drawer").classList.remove("hidden");
}

function closeWishlistDrawer() { document.getElementById("wishlist-drawer").classList.add("hidden"); }
function openCartDrawer() { document.getElementById("cart-drawer").classList.remove("hidden"); }
function closeCartDrawer() { document.getElementById("cart-drawer").classList.add("hidden"); }
function closeProductModal() { document.getElementById("product-modal").classList.add("hidden"); }
function closeCheckoutModal() { document.getElementById("checkout-modal").classList.add("hidden"); }
function closePurchasedHistory() { document.getElementById("purchased-history-modal").classList.add("hidden"); }
function closeTrackingModal() { document.getElementById("tracking-modal").classList.add("hidden"); }

function toggleTheme() {
    document.body.classList.toggle("dark-mode");
}

function showToast(msg) {
    const toast = document.getElementById("store-toast");
    toast.textContent = msg;
    toast.classList.remove("hidden");
    setTimeout(() => toast.classList.add("hidden"), 3000);
}

function startFlashSaleTimer() {
    let seconds = 16092;
    setInterval(() => {
        seconds--;
        const h = String(Math.floor(seconds / 3600)).padStart(2, '0');
        const m = String(Math.floor((seconds % 3600) / 60)).padStart(2, '0');
        const s = String(seconds % 60).padStart(2, '0');
        document.getElementById("deal-timer").textContent = `${h} : ${m} : ${s}`;
    }, 1000);
}

function escapeHtml(str) {
    return str.replace(/[&<>'"]/g, tag => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[tag] || tag));
}


//python -m uvicorn main:app --reload
// python -m http.server 3000