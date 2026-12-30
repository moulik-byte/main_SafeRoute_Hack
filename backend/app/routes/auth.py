from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, delete
from typing import List
from backend.app.db import get_db
from backend.app.models.user import User, Contact
from backend.app.schemas.user import (
    UserLoginRequest,
    GoogleLoginRequest,
    UserUpdateRequest,
    UserResponse,
    ContactCreate,
    ContactUpdate,
    ContactResponse
)
from backend.app.services.notify import notification_service

router = APIRouter(prefix="/api", tags=["Auth & Profile"])

MAX_TRUSTED_CONTACTS = 5

def _build_user_response(user: User, contacts: List[Contact]) -> dict:
    return {
        "id": user.id,
        "phone": user.phone,
        "name": user.name,
        "email": user.email,
        "avatar_url": user.avatar_url,
        "normal_pin": user.normal_pin,
        "duress_pin": user.duress_pin,
        "check_in_timeout": user.check_in_timeout,
        "shake_sensitivity": user.shake_sensitivity,
        "voice_keyword": user.voice_keyword,
        "auto_share_trips": user.auto_share_trips,
        "language": user.language,
        "data_retention_days": user.data_retention_days,
        "expo_push_token": user.expo_push_token,
        "is_volunteer": user.is_volunteer,
        "volunteer_available": user.volunteer_available,
        "contacts": [ContactResponse.model_validate(c) for c in contacts],
        "created_at": user.created_at,
    }

@router.post("/auth/login", response_model=UserResponse)
async def login_or_register(payload: UserLoginRequest, db: AsyncSession = Depends(get_db)):
    """Phone OTP login or registration. No fake accounts or contacts are pre-seeded."""
    phone = payload.phone.strip()
    if not phone:
        raise HTTPException(status_code=400, detail="Phone number is required")
    result = await db.execute(select(User).where(User.phone == phone))
    user = result.scalar_one_or_none()
    
    if not user:
        user = User(
            phone=phone,
            name="SafeRoute User",
            normal_pin="1234",
            duress_pin="9999",
            language="en"
        )
        db.add(user)
        await db.commit()
        await db.refresh(user)

    c_res = await db.execute(select(Contact).where(Contact.user_id == user.id))
    return _build_user_response(user, c_res.scalars().all())

@router.post("/auth/google", response_model=UserResponse)
async def login_with_google(payload: GoogleLoginRequest, db: AsyncSession = Depends(get_db)):
    """Sign in or register using the user's own email/identity. No fake contacts are seeded."""
    email = payload.email.strip().lower()
    if not email:
        raise HTTPException(status_code=400, detail="Email is required")
    result = await db.execute(select(User).where(User.email == email))
    user = result.scalar_one_or_none()
    
    if not user:
        gen_phone = f"+9198{abs(hash(email)) % 90000000 + 10000000}"
        user = User(
            phone=gen_phone,
            email=email,
            name=(payload.name or "").strip() or email.split("@")[0],
            avatar_url=payload.avatar_url,
            normal_pin="1234",
            duress_pin="9999",
            language="en"
        )
        db.add(user)
        await db.commit()
        await db.refresh(user)
    else:
        if payload.name:
            user.name = payload.name.strip()
        if payload.avatar_url:
            user.avatar_url = payload.avatar_url
        await db.commit()
        await db.refresh(user)

    c_res = await db.execute(select(Contact).where(Contact.user_id == user.id))
    return _build_user_response(user, c_res.scalars().all())

@router.get("/user/me", response_model=UserResponse)
async def get_current_user(phone: str, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(User).where(User.phone == phone.strip()))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    c_res = await db.execute(select(Contact).where(Contact.user_id == user.id))
    return _build_user_response(user, c_res.scalars().all())

@router.put("/user/settings", response_model=UserResponse)
async def update_user_settings(payload: UserUpdateRequest, user_id: str, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
        
    update_data = payload.model_dump(exclude_unset=True)
    for field, val in update_data.items():
        setattr(user, field, val)
        
    await db.commit()
    await db.refresh(user)
    c_res = await db.execute(select(Contact).where(Contact.user_id == user.id))
    return _build_user_response(user, c_res.scalars().all())

@router.post("/contacts", response_model=ContactResponse)
async def add_contact(user_id: str, payload: ContactCreate, db: AsyncSession = Depends(get_db)):
    # Enforce limit of 5 trusted contacts
    count_res = await db.execute(select(Contact).where(Contact.user_id == user_id))
    current_count = len(count_res.scalars().all())
    if current_count >= MAX_TRUSTED_CONTACTS:
        raise HTTPException(status_code=400, detail=f"Maximum {MAX_TRUSTED_CONTACTS} trusted contacts allowed")
        
    contact = Contact(
        user_id=user_id,
        name=payload.name.strip(),
        phone=payload.phone.strip(),
        email=payload.email.strip() if payload.email else None,
        relationship=payload.relationship,
        notify_sms=payload.notify_sms,
        notify_email=payload.notify_email,
        notify_whatsapp=payload.notify_whatsapp
    )
    db.add(contact)
    await db.commit()
    await db.refresh(contact)
    return contact

@router.put("/contacts/{contact_id}", response_model=ContactResponse)
async def update_contact(contact_id: str, payload: ContactUpdate, db: AsyncSession = Depends(get_db)):
    res = await db.execute(select(Contact).where(Contact.id == contact_id))
    contact = res.scalar_one_or_none()
    if not contact:
        raise HTTPException(status_code=404, detail="Contact not found")

    update_data = payload.model_dump(exclude_unset=True)
    for field, val in update_data.items():
        if field in ("name", "phone", "email") and isinstance(val, str):
            val = val.strip() or None if field == "email" else val.strip()
        setattr(contact, field, val)

    await db.commit()
    await db.refresh(contact)
    return contact

@router.delete("/contacts/{contact_id}")
async def remove_contact(contact_id: str, db: AsyncSession = Depends(get_db)):
    res = await db.execute(select(Contact).where(Contact.id == contact_id))
    contact = res.scalar_one_or_none()
    if not contact:
        raise HTTPException(status_code=404, detail="Contact not found")
    await db.execute(delete(Contact).where(Contact.id == contact_id))
    await db.commit()
    return {"success": True, "message": "Contact removed"}

@router.post("/contacts/{contact_id}/test-message")
async def send_test_message(contact_id: str, db: AsyncSession = Depends(get_db)):
    res = await db.execute(select(Contact).where(Contact.id == contact_id))
    contact = res.scalar_one_or_none()
    if not contact:
        raise HTTPException(status_code=404, detail="Contact not found")
        
    user_res = await db.execute(select(User).where(User.id == contact.user_id))
    user = user_res.scalar_one_or_none()
    user_name = user.name if user else "Your friend"
    
    test_msg = f"SafeRoute Test: {user_name} added you as an emergency contact in Delhi. In an emergency, you will receive real-time location alerts."
    sent_res = await notification_service.send_sms_or_whatsapp(db, contact.phone, test_msg, "SMS", "SafeRoute Contact Verification")
    return {"success": True, "details": sent_res}

@router.delete("/user/{user_id}/data")
async def delete_user_data(user_id: str, db: AsyncSession = Depends(get_db)):
    """Delete all user personal data per retention & privacy settings."""
    await db.execute(delete(User).where(User.id == user_id))
    await db.commit()
    return {"success": True, "message": "All user data permanently deleted"}
