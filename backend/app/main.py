from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.core.supabase import supabase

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