/* ==========================================================================
   ADMIN.JS - JavaScript logic for Store Manager Admin Panel
   Communicates directly with Python FastAPI Server at http://127.0.0.1:8000
   ========================================================================== */

const API_BASE_URL = "http://127.0.0.1:8000";
let globalProducts = [];

// Initialize Dashboard on Page Load
document.addEventListener("DOMContentLoaded", () => {
    fetchInventory();
    fetchStats();
});

/**
 * Fetch all inventory items from Python FastAPI endpoint: GET /api/products
 */
async function fetchInventory() {
    const tbody = document.getElementById("inventory-tbody");
    tbody.innerHTML = `<tr><td colspan="8" class="loading-cell">Connecting to Python FastAPI...</td></tr>`;

    try {
        const response = await fetch(`${API_BASE_URL}/api/products`);
        if (!response.ok) {
            throw new Error(`HTTP error! Status: ${response.status}`);
        }
        globalProducts = await response.json();
        renderTable(globalProducts);
    } catch (error) {
        console.error("FastAPI Fetch Error:", error);
        tbody.innerHTML = `
            <tr>
                <td colspan="8" style="color: #EF4444; text-align: center; padding: 2rem;">
                    <strong>⚠️ Connection Error:</strong> Unable to connect to Python FastAPI backend.<br>
                    Make sure main.py is running on <code>http://127.0.0.1:8000</code>.
                </td>
            </tr>
        `;
    }
}

/**
 * Fetch overview statistics from FastAPI endpoint: GET /api/admin/stats
 */
async function fetchStats() {
    try {
        const response = await fetch(`${API_BASE_URL}/api/admin/stats`);
        if (response.ok) {
            const data = await response.json();
            document.getElementById("stat-total-products").textContent = data.total_products;
            document.getElementById("stat-total-units").textContent = data.total_inventory_units;
            document.getElementById("stat-low-stock").textContent = data.low_stock_alerts_count;
            document.getElementById("stat-categories").textContent = data.active_categories.length;
        }
    } catch (error) {
        console.error("Stats Fetch Error:", error);
    }
}

/**
 * Render items in the table view
 */
function renderTable(products) {
    const tbody = document.getElementById("inventory-tbody");
    
    if (!products || products.length === 0) {
        tbody.innerHTML = `<tr><td colspan="8" style="text-align:center;">No items found in catalog.</td></tr>`;
        return;
    }

    tbody.innerHTML = products.map(p => `
        <tr>
            <td><strong>#${p.id}</strong></td>
            <td>
                <div class="product-cell">
                    <img src="${p.image_url}" alt="${p.name}" class="product-img-thumb" onerror="this.src='https://via.placeholder.com/40'">
                    <div>
                        <strong>${escapeHtml(p.name)}</strong>
                        <div style="font-size:0.75rem; color:#94A3B8;">${escapeHtml(p.description.substring(0, 45))}...</div>
                    </div>
                </div>
            </td>
            <td>${escapeHtml(p.category)}</td>
            <td><strong style="color:#10B981;">$${p.price.toFixed(2)}</strong></td>
            <td>${escapeHtml(p.unit)}</td>
            <td>
                ${p.is_organic 
                    ? '<span class="tag-organic">Organic</span>' 
                    : '<span class="tag-standard">Standard</span>'}
            </td>
            <td>
                <strong style="color: ${p.stock_count < 20 ? '#EF4444' : '#F8FAFC'}">
                    ${p.stock_count} units
                </strong>
            </td>
            <td>
                <button class="btn-danger-sm" onclick="confirmDelete(${p.id}, '${escapeQuotes(p.name)}')">
                    🗑️ Delete
                </button>
            </td>
        </tr>
    `).join("");
}

/**
 * ADMIN ACTION: Delete product by calling FastAPI endpoint DELETE /api/admin/products/{id}
 */
async function confirmDelete(id, name) {
    if (!confirm(`Are you sure you want to delete "${name}" (#${id}) from inventory?`)) {
        return;
    }

    try {
        const response = await fetch(`${API_BASE_URL}/api/admin/products/${id}`, {
            method: "DELETE"
        });

        if (!response.ok) {
            const err = await response.json();
            throw new Error(err.detail || "Failed to delete product.");
        }

        showToast(`✅ "${name}" deleted successfully!`);
        fetchInventory();
        fetchStats();
    } catch (error) {
        alert(`Error deleting product: ${error.message}`);
    }
}

/**
 * ADMIN ACTION: Add new product by sending POST to FastAPI endpoint POST /api/admin/products
 */
async function handleFormSubmit(event) {
    event.preventDefault();

    const newProductPayload = {
        name: document.getElementById("input-name").value,
        category: document.getElementById("input-category").value,
        price: parseFloat(document.getElementById("input-price").value),
        unit: document.getElementById("input-unit").value,
        stock_count: parseInt(document.getElementById("input-stock").value),
        discount_percent: parseInt(document.getElementById("input-discount").value) || 0,
        is_organic: document.getElementById("input-organic").value === "true",
        image_url: document.getElementById("input-image").value,
        description: document.getElementById("input-description").value
    };

    try {
        const response = await fetch(`${API_BASE_URL}/api/admin/products`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(newProductPayload)
        });

        if (!response.ok) {
            const err = await response.json();
            throw new Error(err.detail || "Validation Error");
        }

        const createdItem = await response.json();
        showToast(`🎉 New Product Added: #${createdItem.id} ${createdItem.name}`);
        closeAddModal();
        document.getElementById("add-product-form").reset();
        fetchInventory();
        fetchStats();
    } catch (error) {
        alert(`Failed to add product: ${error.message}`);
    }
}

// Search & Filter Helper
function filterTable() {
    const query = document.getElementById("search-input").value.toLowerCase();
    const cat = document.getElementById("category-select").value;

    const filtered = globalProducts.filter(p => {
        const matchesCategory = cat === "All" || p.category === cat;
        const matchesQuery = p.name.toLowerCase().includes(query) || p.description.toLowerCase().includes(query);
        return matchesCategory && matchesQuery;
    });

    renderTable(filtered);
}

// Modal Controls
function openAddModal() {
    document.getElementById("add-modal").classList.remove("hidden");
}

function closeAddModal() {
    document.getElementById("add-modal").classList.add("hidden");
}

// Toast Helper
function showToast(msg) {
    const toast = document.getElementById("toast-notification");
    toast.textContent = msg;
    toast.classList.remove("hidden");
    setTimeout(() => {
        toast.classList.add("hidden");
    }, 4000);
}

function escapeHtml(str) {
    return str.replace(/[&<>'"]/g, 
        tag => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[tag] || tag)
    );
}

function escapeQuotes(str) {
    return str.replace(/'/g, "\\'");
}
