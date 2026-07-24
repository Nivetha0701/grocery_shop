"""
=============================================================================
MAIN.PY - Python FastAPI Application Server
=============================================================================
"""

import uvicorn
from fastapi import FastAPI, HTTPException, status, Query
from fastapi.middleware.cors import CORSMiddleware
from typing import List, Optional

from models import Product, ProductCreate, ProductUpdate, ReviewCreate, CheckoutRequest, Order
import database as db


app = FastAPI(
    title="FreshGrocer E-Commerce & Admin API",
    description="Python FastAPI backend powering Grocery Storefront, Checkout, Wishlist, Order History & Admin Panel.",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# =============================================================================
# PUBLIC & CUSTOMER ENDPOINTS
# =============================================================================

@app.get("/", summary="Root Endpoint")
def read_root():
    return {
        "status": "online",
        "message": "Welcome to FreshGrocer Python FastAPI Backend Server!",
        "docs_url": "http://127.0.0.1:8000/docs",
        "admin_api": "http://127.0.0.1:8000/api/admin/stats"
    }


@app.get("/api/products", response_model=List[Product], summary="Get Catalog Products")
def get_products(
    category: Optional[str] = Query(None, description="Filter products by category name"),
    search: Optional[str] = Query(None, description="Search keyword in title or description")
):
    return db.get_all_products(category=category, search=search)


@app.get("/api/products/{product_id}", response_model=Product, summary="Get Product Details")
def get_product_by_id(product_id: int):
    product = db.get_product_by_id(product_id)
    if not product:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Product with ID {product_id} not found."
        )
    return product


@app.post("/api/products/{product_id}/like", response_model=Product, summary="Toggle Product Wishlist/Like")
def toggle_like(product_id: int):
    product = db.toggle_product_like(product_id)
    if not product:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Product #{product_id} not found."
        )
    return product


@app.get("/api/wishlist", response_model=List[Product], summary="Get Liked Products")
def get_wishlist():
    all_products = db.get_all_products()
    return [p for p in all_products if p.get("is_liked", False)]


@app.post("/api/products/{product_id}/reviews", response_model=Product, summary="Add Customer Review & Rating")
def add_review(product_id: int, review_data: ReviewCreate):
    updated_product = db.add_product_review(product_id, review_data)
    if not updated_product:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Product #{product_id} not found."
        )
    return updated_product


@app.post("/api/checkout", response_model=Order, status_code=status.HTTP_201_CREATED, summary="Customer Checkout")
def process_checkout(checkout_data: CheckoutRequest):
    if not checkout_data.items:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot place order with an empty cart."
        )
    new_order = db.create_order(checkout_data)
    return new_order


@app.get("/api/orders", response_model=List[Order], summary="Get Customer Purchased Items History")
def get_purchased_orders():
    return db.get_all_orders()


# =============================================================================
# ADMIN / MANAGER ENDPOINTS
# =============================================================================

@app.get("/api/admin/stats", summary="Store Manager Overview Analytics")
def get_admin_stats():
    products = db.get_all_products()
    total_products = len(products)
    total_stock = sum(p["stock_count"] for p in products)
    low_stock_items = [p["name"] for p in products if p["stock_count"] < 20]
    categories = list(set(p["category"] for p in products))
    
    return {
        "total_products": total_products,
        "total_inventory_units": total_stock,
        "active_categories": categories,
        "low_stock_alerts_count": len(low_stock_items),
        "low_stock_items": low_stock_items
    }


@app.post(
    "/api/admin/products", 
    response_model=Product, 
    status_code=status.HTTP_201_CREATED,
    summary="Admin: Add New Product"
)
def add_new_product(product_data: ProductCreate):
    created_product = db.create_product(product_data)
    return created_product


@app.delete("/api/admin/products/{product_id}", status_code=status.HTTP_200_OK, summary="Admin: Delete Product")
def remove_product(product_id: int):
    success = db.delete_product(product_id)
    if not success:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Cannot delete. Product with ID {product_id} does not exist."
        )
    return {
        "success": True,
        "message": f"Product #{product_id} successfully removed from store catalog."
    }


@app.patch("/api/admin/products/{product_id}", response_model=Product, summary="Admin: Edit Stock/Price")
def update_product(product_id: int, update_data: ProductUpdate):
    updated_product = db.update_product_inventory(product_id, update_data)
    if not updated_product:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Product with ID {product_id} not found."
        )
    return updated_product


if __name__ == "__main__":
    uvicorn.run("main:app", host="127.0.0.1", port=8000, reload=True)
