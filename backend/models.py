"""
=============================================================================
MODELS.PY - Complete Data Validation & Pydantic Schemas
=============================================================================
"""

from pydantic import BaseModel, Field
from typing import List, Optional


class ReviewCreate(BaseModel):
    user_name: str = Field(..., example="John Doe")
    rating: float = Field(..., ge=1.0, le=5.0)
    comment: str = Field(..., example="Super fresh and tasty!")


class Review(ReviewCreate):
    id: int
    date: str


class ProductBase(BaseModel):
    name: str = Field(..., example="Organic Fresh Bananas")
    category: str = Field(..., example="Fresh Produce")
    price: float = Field(..., gt=0.0, example=2.99)
    unit: str = Field(..., example="1 lb / Bunch")
    image_url: str = Field(..., example="https://images.unsplash.com/photo-1571771894821-ce9b6c11b08e?w=500")
    is_organic: bool = Field(default=False)
    discount_percent: int = Field(default=0, ge=0, le=100)
    stock_count: int = Field(default=50, ge=0)
    description: str = Field(..., example="Sweet and creamy organic bananas packed with potassium.")


class ProductCreate(ProductBase):
    pass


class ProductUpdate(BaseModel):
    price: Optional[float] = None
    stock_count: Optional[int] = None
    discount_percent: Optional[int] = None


class Product(ProductBase):
    id: int
    rating: float = Field(default=5.0)
    review_count: int = Field(default=0)
    reviews: List[Review] = []
    is_liked: bool = Field(default=False)

    class Config:
        from_attributes = True


class OrderItem(BaseModel):
    product_id: int
    product_name: str
    price: float
    quantity: int
    image_url: str


class CheckoutRequest(BaseModel):
    customer_name: str = Field(..., example="Nivet Demo")
    customer_email: str = Field(..., example="customer@example.com")
    delivery_address: str = Field(..., example="123 Green St, New York, NY 10001")
    delivery_slot: str = Field(..., example="Today: 4:00 PM - 6:00 PM")
    payment_method: str = Field(..., example="Credit Card")
    coupon_code: Optional[str] = None
    items: List[OrderItem]
    subtotal: float
    discount_amount: float
    delivery_fee: float
    tax: float
    total_price: float


class Order(BaseModel):
    order_id: str
    order_date: str
    status: str  # "Preparing", "Out for Delivery", "Delivered"
    customer_name: str
    delivery_address: str
    delivery_slot: str
    payment_method: str
    items: List[OrderItem]
    total_price: float
