from fastapi import FastAPI
from pydantic import BaseModel
from typing import Optional
from fastapi.middleware.cors import CORSMiddleware
from app.core.supabase import supabase

class CreatorCreate(BaseModel):
    username: str
    full_name: Optional[str] = None
    bio: Optional[str] = None
    niche: Optional[str] = None
    followers_count: int = 0
    user_id: Optional[str] = None

class InstagramAccountCreate(BaseModel):
    creator_id: str
    instagram_user_id: Optional[str] = None
    username: str
    access_token: Optional[str] = None
    token_expires_at: Optional[str] = None
    
app = FastAPI(
    title="InsightForge API",
    description="AI-Powered Creator Intelligence & Brand Collaboration Platform",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/")
async def root():
    return {
        "message": "Welcome to InsightForge API",
        "status": "running",
        "version": "1.0.0"
    }

@app.get("/api/health")
async def health_check():
    return {
        "status": "healthy",
        "service": "InsightForge Backend"
    }
    
@app.get("/api/supabase-health")
async def supabase_health():
    try:
        response = supabase.table("brands").select("id").limit(1).execute()

        return {
            "status": "connected",
            "database": "Supabase PostgreSQL",
            "message": "Database connection successful!"
        }

    except Exception as e:
        return {
            "status": "error",
            "message": str(e)
        }
        
@app.get("/api/creators")
async def get_creators():
    try:
        response = (
            supabase
            .table("creator_profiles")
            .select("*")
            .limit(50)
            .execute()
        )

        return {
            "success": True,
            "count": len(response.data),
            "creators": response.data
        }

    except Exception as e:
        return {
            "success": False,
            "error": str(e)
        }        
        
@app.post("/api/creators")
async def create_creator(creator: CreatorCreate):
    try:
        creator_data = creator.model_dump(exclude_none=True)

        response = (
            supabase
            .table("creator_profiles")
            .insert(creator_data)
            .execute()
        )

        return {
            "success": True,
            "message": "Creator profile created successfully!",
            "creator": response.data[0] if response.data else None
        }

    except Exception as e:
        return {
            "success": False,
            "error": str(e)
        }
        
@app.post("/api/instagram/connect")
async def connect_instagram(account: InstagramAccountCreate):
    try:
        account_data = account.model_dump(exclude_none=True)

        response = (
            supabase
            .table("instagram_accounts")
            .insert(account_data)
            .execute()
        )

        return {
            "success": True,
            "message": "Instagram account linked successfully!",
            "account": response.data[0] if response.data else None
        }

    except Exception as e:
        return {
            "success": False,
            "error": str(e)
        }