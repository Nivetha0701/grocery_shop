"""
=============================================================================
DATABASE.PY - In-Memory Store & Inventory / Order / Wishlist CRUD Logic
=============================================================================
"""

import datetime
from typing import List, Optional
from models import Product, ProductCreate, ProductUpdate, Review, ReviewCreate, CheckoutRequest, Order


INITIAL_PRODUCTS = [
    {
        "id": 1,
        "name": "Organic Fresh Crisp Apples",
        "category": "Fresh Produce",
        "price": 3.99,
        "unit": "1 lb (approx. 3 apples)",
        "image_url": "https://images.unsplash.com/photo-1560806887-1e4cd0b6cbd6?w=500",
        "is_organic": True,
        "discount_percent": 15,
        "stock_count": 45,
        "description": "Crisp, juicy organic Honeycrisp apples harvested fresh from local orchards.",
        "rating": 4.8,
        "review_count": 24,
        "is_liked": False,
        "reviews": [
            {
                "id": 101,
                "user_name": "Sarah Jenkins",
                "rating": 5.0,
                "comment": "Exceptionally sweet and crunchy! My kids love these for school snacks.",
                "date": "2026-07-18"
            },
            {
                "id": 102,
                "user_name": "David M.",
                "rating": 4.6,
                "comment": "Fresh quality. Delivered quickly in cool packaging.",
                "date": "2026-07-15"
            }
        ]
    },
    {
        "id": 2,
        "name": "Farm Fresh Organic Whole Milk",
        "category": "Dairy & Eggs",
        "price": 4.49,
        "unit": "1 Gallon (3.78 L)",
        "image_url": "https://images.unsplash.com/photo-1563636619-e9143da7973b?w=500",
        "is_organic": True,
        "discount_percent": 0,
        "stock_count": 30,
        "description": "Pasteurized 100% grass-fed organic whole milk enriched with Vitamin D.",
        "rating": 4.9,
        "review_count": 42,
        "is_liked": True,
        "reviews": [
            {
                "id": 103,
                "user_name": "Elena Rostova",
                "rating": 5.0,
                "comment": "Rich cream top quality! Tastes like real farm milk.",
                "date": "2026-07-19"
            }
        ]
    },
    {
        "id": 3,
        "name": "Artisanal Whole Wheat Sourdough Bread",
        "category": "Bakery & Snacks",
        "price": 5.25,
        "unit": "1 Loaf (500g)",
        "image_url": "https://images.unsplash.com/photo-1589367920969-ab8e050bbb04?w=500",
        "is_organic": False,
        "discount_percent": 10,
        "stock_count": 18,
        "description": "Slow-fermented sourdough handcrafted daily with organic whole wheat flour.",
        "rating": 4.7,
        "review_count": 19,
        "is_liked": False,
        "reviews": [
            {
                "id": 104,
                "user_name": "Marcus Vance",
                "rating": 4.7,
                "comment": "Crispy crust and chewy interior. Perfect for breakfast avocado toast!",
                "date": "2026-07-20"
            }
        ]
    },
    {
        "id": 4,
        "name": "Avocado Oil Extra Virgin Cold Pressed",
        "category": "Pantry Staples",
        "price": 9.99,
        "unit": "500 ml Bottle",
        "image_url": "https://images.unsplash.com/photo-1526947425960-945c6e72858f?w=500",
        "is_organic": True,
        "discount_percent": 20,
        "stock_count": 60,
        "description": "Premium cold-pressed avocado oil with high smoke point for cooking & salads.",
        "rating": 4.9,
        "review_count": 31,
        "is_liked": False,
        "reviews": []
    },
    {
        "id": 5,
        "name": "Fresh Wild Salmon Fillet",
        "category": "Meat & Seafood",
        "price": 14.99,
        "unit": "1 lb (450g)",
        "image_url": "https://images.unsplash.com/photo-1519708227418-c8fd9a32b7a2?w=500",
        "is_organic": False,
        "discount_percent": 5,
        "stock_count": 22,
        "description": "Sustainably wild-caught Alaskan salmon, rich in Omega-3 fatty acids.",
        "rating": 4.9,
        "review_count": 56,
        "is_liked": False,
        "reviews": []
    },
    {
        "id": 6,
        "name": "Organic Hass Avocados Pack",
        "category": "Fresh Produce",
        "price": 4.99,
        "unit": "Bag of 4 Avocados",
        "image_url": "https://images.unsplash.com/photo-1523049673857-eb18f1d7b578?w=500",
        "is_organic": True,
        "discount_percent": 0,
        "stock_count": 40,
        "description": "Ripe, creamy organic Hass avocados. Perfect for guacamole, salads, and toast.",
        "rating": 4.8,
        "review_count": 18,
        "is_liked": True,
        "reviews": []
    },
    {
        "id": 7,
        "name": "Greek Style Plain Yogurt",
        "category": "Dairy & Eggs",
        "price": 3.49,
        "unit": "32 oz Tub",
        "image_url": "https://images.unsplash.com/photo-1488477181946-6428a0291777?w=500",
        "is_organic": False,
        "discount_percent": 10,
        "stock_count": 35,
        "description": "Thick and creamy high-protein probiotic Greek yogurt with zero added sugar.",
        "rating": 4.6,
        "review_count": 14,
        "is_liked": False,
        "reviews": []
    },
    {
        "id": 8,
        "name": "Organic Baby Spinach Leaves",
        "category": "Fresh Produce",
        "price": 2.99,
        "unit": "5 oz Clamshell",
        "image_url": "https://images.unsplash.com/photo-1576045057995-568f588f82fb?w=500",
        "is_organic": True,
        "discount_percent": 0,
        "stock_count": 50,
        "description": "Pre-washed tender organic baby spinach leaves, ideal for salads and green smoothies.",
        "rating": 4.9,
        "review_count": 27,
        "is_liked": False,
        "reviews": []
    }
]

# Database state stored in memory
products_db: List[dict] = list(INITIAL_PRODUCTS)
next_product_id: int = len(products_db) + 1

# Initial Mock Order History (Purchased Items)
orders_db: List[dict] = [
    {
        "order_id": "ORD-98231",
        "order_date": "2026-07-20 14:30",
        "status": "Delivered",
        "customer_name": "Nivet Customer",
        "delivery_address": "123 Green Ave, New York, NY 10001",
        "delivery_slot": "Yesterday: 4:00 PM - 6:00 PM",
        "payment_method": "Credit Card (•••• 4242)",
        "items": [
            {
                "product_id": 1,
                "product_name": "Organic Fresh Crisp Apples",
                "price": 3.99,
                "quantity": 2,
                "image_url": "https://images.unsplash.com/photo-1560806887-1e4cd0b6cbd6?w=500"
            },
            {
                "product_id": 2,
                "product_name": "Farm Fresh Organic Whole Milk",
                "price": 4.49,
                "quantity": 1,
                "image_url": "https://images.unsplash.com/photo-1563636619-e9143da7973b?w=500"
            }
        ],
        "total_price": 12.47
    }
]


def get_all_products(category: Optional[str] = None, search: Optional[str] = None) -> List[dict]:
    results = products_db
    if category and category.strip() and category != "All":
        results = [p for p in results if p["category"].lower() == category.lower()]
    
    if search and search.strip():
        query = search.lower().strip()
        results = [
            p for p in results 
            if query in p["name"].lower() or query in p["description"].lower() or query in p["category"].lower()
        ]
    return results


def get_product_by_id(product_id: int) -> Optional[dict]:
    for p in products_db:
        if p["id"] == product_id:
            return p
    return None


def create_product(product_data: ProductCreate) -> dict:
    global next_product_id
    
    new_product_dict = product_data.model_dump()
    new_product_dict["id"] = next_product_id
    new_product_dict["rating"] = 5.0
    new_product_dict["review_count"] = 0
    new_product_dict["is_liked"] = False
    new_product_dict["reviews"] = []
    
    next_product_id += 1
    products_db.append(new_product_dict)
    return new_product_dict


def delete_product(product_id: int) -> bool:
    global products_db
    for i, p in enumerate(products_db):
        if p["id"] == product_id:
            products_db.pop(i)
            return True
    return False


def update_product_inventory(product_id: int, update_data: ProductUpdate) -> Optional[dict]:
    product = get_product_by_id(product_id)
    if not product:
        return None
    
    updates = update_data.model_dump(exclude_unset=True)
    for key, value in updates.items():
        if value is not None:
            product[key] = value
            
    return product


def toggle_product_like(product_id: int) -> Optional[dict]:
    product = get_product_by_id(product_id)
    if not product:
        return None
    product["is_liked"] = not product.get("is_liked", False)
    return product


def add_product_review(product_id: int, review_data: ReviewCreate) -> Optional[dict]:
    product = get_product_by_id(product_id)
    if not product:
        return None
    
    new_review = {
        "id": len(product["reviews"]) + 201,
        "user_name": review_data.user_name,
        "rating": review_data.rating,
        "comment": review_data.comment,
        "date": datetime.date.today().isoformat()
    }
    
    product["reviews"].insert(0, new_review)
    product["review_count"] = len(product["reviews"])
    
    # Recalculate average star rating
    total_stars = sum(r["rating"] for r in product["reviews"])
    product["rating"] = round(total_stars / product["review_count"], 1)
    
    return product


def create_order(checkout_data: CheckoutRequest) -> dict:
    import random
    order_id = f"ORD-{random.randint(10000, 99999)}"
    now_str = datetime.datetime.now().strftime("%Y-%m-%d %H:%M")
    
    new_order = {
        "order_id": order_id,
        "order_date": now_str,
        "status": "Out for Delivery",
        "customer_name": checkout_data.customer_name,
        "delivery_address": checkout_data.delivery_address,
        "delivery_slot": checkout_data.delivery_slot,
        "payment_method": checkout_data.payment_method,
        "items": [item.model_dump() for item in checkout_data.items],
        "total_price": round(checkout_data.total_price, 2)
    }
    
    # Deduct purchased quantities from stock inventory
    for item in checkout_data.items:
        prod = get_product_by_id(item.product_id)
        if prod:
            prod["stock_count"] = max(0, prod["stock_count"] - item.quantity)
            
    orders_db.insert(0, new_order)
    return new_order


def get_all_orders() -> List[dict]:
    return orders_db
