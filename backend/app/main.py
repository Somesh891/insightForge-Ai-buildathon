import asyncio

from contextlib import asynccontextmanager
from app.services.audience_growth_service import (
    audience_growth_collector,
)

from collections import defaultdict
from datetime import datetime

from fastapi import FastAPI, HTTPException, Query
from pydantic import BaseModel
from typing import Optional
from fastapi.middleware.cors import CORSMiddleware

from app.core.supabase import supabase

from fastapi import HTTPException
from app.services.ai_insights_service import AIInsightsService
from app.services.content_intelligence_service import ContentIntelligenceService
from app.services.brand_discovery_service import BrandDiscoveryService


# ==========================================
# PYDANTIC MODELS
# ==========================================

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


class BrandDiscoveryRequest(BaseModel):
    creator_id: str
    upcoming_content: str


# ==========================================
# APPLICATION CONFIGURATION
# ==========================================

@asynccontextmanager
async def lifespan(app: FastAPI):
    collector_task = asyncio.create_task(
        audience_growth_collector()
    )

    yield

    collector_task.cancel()

    try:
        await collector_task
    except asyncio.CancelledError:
        pass


app = FastAPI(
    title="InsightForge API",
    description="AI-Powered Creator Intelligence & Brand Collaboration Platform",
    version="1.0.0",
    lifespan=lifespan
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ==========================================
# CONSTANTS
# ==========================================

DEFAULT_CREATOR_ID = "3ca873c3-9b57-4d16-917f-ae963a7bd6d0"


# ==========================================
# HELPER FUNCTIONS
# ==========================================

def fetch_creator(creator_id: str):

    response = (
        supabase.table("creator_profiles")
        .select("*")
        .eq("id", creator_id)
        .limit(1)
        .execute()
    )

    if not response.data:
        raise HTTPException(
            status_code=404,
            detail="Creator profile not found."
        )

    return response.data[0]


def fetch_creator_posts(creator_id: str):

    response = (
        supabase.table("posts")
        .select(
            "id,instagram_media_id,caption,media_type,"
            "published_at,reach,impressions,likes,"
            "comments,saves,shares"
        )
        .eq("creator_id", creator_id)
        .order("published_at", desc=True)
        .limit(1000)
        .execute()
    )

    return response.data or []


def safe_sum(posts, field):

    return sum(
        int(post.get(field) or 0)
        for post in posts
    )


def calculate_engagement(posts):

    total_interactions = sum(
        safe_sum([post], "likes")
        + safe_sum([post], "comments")
        + safe_sum([post], "saves")
        + safe_sum([post], "shares")
        for post in posts
    )

    total_reach = safe_sum(posts, "reach")

    if total_reach == 0:
        return 0

    return round(
        (total_interactions / total_reach) * 100,
        2
    )


# ==========================================
# BASIC ROUTES
# ==========================================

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

        supabase.table("brands").select("id").limit(1).execute()

        return {
            "status": "connected",
            "database": "Supabase PostgreSQL",
            "message": "Database connection successful!"
        }

    except Exception:

        raise HTTPException(
            status_code=503,
            detail="Database connection failed."
        )


# ==========================================
# CREATOR ROUTES
# ==========================================

@app.get("/api/creators")
async def get_creators():

    try:

        response = (
            supabase.table("creator_profiles")
            .select("*")
            .limit(50)
            .execute()
        )

        return {
            "success": True,
            "count": len(response.data),
            "creators": response.data
        }

    except Exception as error:

        raise HTTPException(
            status_code=500,
            detail=str(error)
        )


@app.post("/api/creators")
async def create_creator(creator: CreatorCreate):

    try:

        creator_data = creator.model_dump(exclude_none=True)

        response = (
            supabase.table("creator_profiles")
            .insert(creator_data)
            .execute()
        )

        return {
            "success": True,
            "message": "Creator profile created successfully!",
            "creator": response.data[0] if response.data else None
        }

    except Exception as error:

        raise HTTPException(
            status_code=500,
            detail=str(error)
        )


# ==========================================
# INSTAGRAM ACCOUNT ROUTES
# ==========================================

@app.post("/api/instagram/connect")
async def connect_instagram(account: InstagramAccountCreate):

    try:

        account_data = account.model_dump(exclude_none=True)

        response = (
            supabase.table("instagram_accounts")
            .insert(account_data)
            .execute()
        )

        return {
            "success": True,
            "message": "Instagram account linked successfully!",
            "account": response.data[0] if response.data else None
        }

    except Exception as error:

        raise HTTPException(
            status_code=500,
            detail=str(error)
        )


# ==========================================
# ANALYTICS API
# ==========================================

# ------------------------------------------
# 1. ANALYTICS OVERVIEW
# ------------------------------------------

@app.get("/api/analytics/overview")
async def analytics_overview(
    creator_id: str = DEFAULT_CREATOR_ID
):

    try:

        creator = fetch_creator(creator_id)
        posts = fetch_creator_posts(creator_id)

        total_reach = safe_sum(posts, "reach")

        available_impressions = [
            post["impressions"]
            for post in posts
            if post.get("impressions") is not None
        ]

        total_impressions = (
            sum(available_impressions)
            if available_impressions
            else None
        )

        total_interactions = (
            safe_sum(posts, "likes")
            + safe_sum(posts, "comments")
            + safe_sum(posts, "saves")
            + safe_sum(posts, "shares")
        )

        return {
            "success": True,
            "creator": {
                "id": creator["id"],
                "username": creator.get("username"),
                "full_name": creator.get("full_name"),
                "niche": creator.get("niche"),
                "followers": creator.get("followers_count", 0)
            },
            "overview": {
                "total_posts": len(posts),
                "total_reach": total_reach,
                "total_impressions": total_impressions,
                "total_likes": safe_sum(posts, "likes"),
                "total_comments": safe_sum(posts, "comments"),
                "total_saves": safe_sum(posts, "saves"),
                "total_shares": safe_sum(posts, "shares"),
                "total_interactions": total_interactions,
                "engagement_rate": calculate_engagement(posts)
            }
        }

    except HTTPException:
        raise

    except Exception as error:

        raise HTTPException(
            status_code=500,
            detail=str(error)
        )


# ------------------------------------------
# 2. HISTORICAL POSTS
# ------------------------------------------

@app.get("/api/analytics/posts")
async def analytics_posts(
    creator_id: str = DEFAULT_CREATOR_ID,
    limit: int = Query(50, ge=1, le=100),
    offset: int = Query(0, ge=0)
):

    try:

        fetch_creator(creator_id)

        response = (
            supabase.table("posts")
            .select("*", count="exact")
            .eq("creator_id", creator_id)
            .order("published_at", desc=True)
            .range(offset, offset + limit - 1)
            .execute()
        )

        return {
            "success": True,
            "total": response.count,
            "limit": limit,
            "offset": offset,
            "posts": response.data
        }

    except HTTPException:
        raise

    except Exception as error:

        raise HTTPException(
            status_code=500,
            detail=str(error)
        )


# ------------------------------------------
# 3. TOP PERFORMING POSTS
# ------------------------------------------

@app.get("/api/analytics/top-posts")
async def top_posts(
    creator_id: str = DEFAULT_CREATOR_ID,
    limit: int = Query(10, ge=1, le=50)
):

    try:

        fetch_creator(creator_id)

        posts = fetch_creator_posts(creator_id)

        posts.sort(
            key=lambda post: (
                post.get("reach") or 0
            ),
            reverse=True
        )

        return {
            "success": True,
            "count": min(limit, len(posts)),
            "top_posts": posts[:limit]
        }

    except HTTPException:
        raise

    except Exception as error:

        raise HTTPException(
            status_code=500,
            detail=str(error)
        )


# ------------------------------------------
# 4. MONTHLY PERFORMANCE TRENDS
# ------------------------------------------

@app.get("/api/analytics/trends")
async def analytics_trends(
    creator_id: str = DEFAULT_CREATOR_ID
):

    try:

        fetch_creator(creator_id)

        posts = fetch_creator_posts(creator_id)

        monthly_data = defaultdict(
            lambda: {
                "posts": 0,
                "reach": 0,
                "likes": 0,
                "comments": 0,
                "saves": 0,
                "shares": 0
            }
        )

        for post in posts:

            published_at = post.get("published_at")

            if not published_at:
                continue

            month = published_at[:7]

            monthly_data[month]["posts"] += 1

            for metric in [
                "reach",
                "likes",
                "comments",
                "saves",
                "shares"
            ]:

                monthly_data[month][metric] += (
                    post.get(metric) or 0
                )

        trends = [
            {
                "month": month,
                **metrics
            }
            for month, metrics in sorted(monthly_data.items())
        ]

        return {
            "success": True,
            "trends": trends
        }

    except HTTPException:
        raise

    except Exception as error:

        raise HTTPException(
            status_code=500,
            detail=str(error)
        )


# ------------------------------------------
# 5. CONTENT TYPE INSIGHTS
# ------------------------------------------

@app.get("/api/analytics/content-insights")
async def content_insights(
    creator_id: str = DEFAULT_CREATOR_ID
):

    try:

        fetch_creator(creator_id)

        posts = fetch_creator_posts(creator_id)

        grouped = defaultdict(list)

        for post in posts:

            media_type = post.get("media_type") or "UNKNOWN"

            grouped[media_type].append(post)

        insights = []

        for media_type, media_posts in grouped.items():

            insights.append({
                "media_type": media_type,
                "post_count": len(media_posts),
                "total_reach": safe_sum(media_posts, "reach"),
                "total_likes": safe_sum(media_posts, "likes"),
                "total_comments": safe_sum(media_posts, "comments"),
                "total_saves": safe_sum(media_posts, "saves"),
                "total_shares": safe_sum(media_posts, "shares"),
                "engagement_rate": calculate_engagement(media_posts)
            })

        return {
            "success": True,
            "content_insights": insights
        }

    except HTTPException:
        raise

    except Exception as error:

        raise HTTPException(
            status_code=500,
            detail=str(error)
        )
# ==========================================
# BRAND DISCOVERY API
# ==========================================

# ------------------------------------------
# 1. GET ALL BRANDS
# ------------------------------------------

@app.get("/api/brands")
async def get_brands(
    search: Optional[str] = Query(None),
    industry: Optional[str] = Query(None),
    limit: int = Query(50, ge=1, le=100),
    offset: int = Query(0, ge=0)
):

    try:

        query = (
            supabase.table("brands")
            .select("*", count="exact")
        )

        # Search brands by name
        if search:
            query = query.ilike("name", f"%{search}%")

        # Filter by industry
        if industry:
            query = query.eq("industry", industry)

        response = (
            query
            .order("name")
            .range(offset, offset + limit - 1)
            .execute()
        )

        return {
            "success": True,
            "total": response.count,
            "limit": limit,
            "offset": offset,
            "brands": response.data or []
        }

    except Exception as error:

        raise HTTPException(
            status_code=500,
            detail=str(error)
        )


# ------------------------------------------
# 2. GET BRAND BY ID
# ------------------------------------------

@app.get("/api/brands/{brand_id}")
async def get_brand(brand_id: str):

    try:

        response = (
            supabase.table("brands")
            .select("*")
            .eq("id", brand_id)
            .limit(1)
            .execute()
        )

        if not response.data:

            raise HTTPException(
                status_code=404,
                detail="Brand not found."
            )

        return {
            "success": True,
            "brand": response.data[0]
        }

    except HTTPException:
        raise

    except Exception as error:

        raise HTTPException(
            status_code=500,
            detail=str(error)
        )
        
# ==========================================
# CONTENT INTELLIGENCE
# ==========================================

@app.get("/api/content-intelligence")
def get_content_intelligence(creator_id: str):

    try:
        service = ContentIntelligenceService()

        result = service.generate_content_intelligence(
            creator_id=creator_id
        )

        return result

    except ValueError as error:
        raise HTTPException(
            status_code=404,
            detail=str(error)
        )

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=str(error)
        )
                
@app.get("/api/ai/insights")
def generate_ai_insights(creator_id: str):

    try:

        service = AIInsightsService()

        result = service.generate_insights(creator_id)

        return result

    except ValueError as e:

        raise HTTPException(
            status_code=404,
            detail=str(e)
        )

    except Exception as e:

        raise HTTPException(
            status_code=500,
            detail=str(e)
        )


# ==========================================
# AI BRAND DISCOVERY
# ==========================================

@app.post("/api/brands/discover")
async def discover_brands(request: BrandDiscoveryRequest):

    try:
        service = BrandDiscoveryService()

        result = await service.discover_brands(
            creator_id=request.creator_id,
            upcoming_content=request.upcoming_content
        )

        return result

    except ValueError as error:
        raise HTTPException(
            status_code=400,
            detail=str(error)
        )

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=str(error)
        )

# ==========================================
# AUDIENCE GROWTH API
# ==========================================

@app.get("/api/audience-growth")
async def audience_growth(
    creator_id: str = DEFAULT_CREATOR_ID
):
    """
    Return complete follower history and growth analytics.
    Fetches historical snapshots in batches of 500.
    """

    try:
        fetch_creator(creator_id)

        # Fetch all snapshots using pagination
        snapshots = []
        page_size = 500
        offset = 0

        while True:
            response = (
                supabase.table("follower_snapshots")
                .select("follower_count,recorded_at")
                .eq("creator_id", creator_id)
                .order("recorded_at", desc=False)
                .range(offset, offset + page_size - 1)
                .execute()
            )

            batch = response.data or []
            snapshots.extend(batch)

            if len(batch) < page_size:
                break

            offset += page_size

        # Handle empty history
        if not snapshots:
            return {
                "success": True,
                "has_data": False,
                "message": "No follower history available yet.",
                "overview": None,
                "history": [],
                "growth_intervals": []
            }

        # Format historical data
        history = [
            {
                "followers": int(snapshot["follower_count"]),
                "recorded_at": snapshot["recorded_at"]
            }
            for snapshot in snapshots
        ]

        first_count = history[0]["followers"]
        latest_count = history[-1]["followers"]

        net_growth = latest_count - first_count

        growth_percentage = (
            round((net_growth / first_count) * 100, 2)
            if first_count > 0
            else 0
        )

        # Calculate changes between consecutive snapshots
        growth_intervals = []

        for index in range(1, len(history)):
            previous = history[index - 1]
            current = history[index]

            change = (
                current["followers"] - previous["followers"]
            )

            growth_intervals.append({
                "recorded_at": current["recorded_at"],
                "previous_followers": previous["followers"],
                "current_followers": current["followers"],
                "net_change": change
            })

        return {
            "success": True,
            "has_data": True,

            "overview": {
                "current_followers": latest_count,
                "starting_followers": first_count,
                "net_growth": net_growth,
                "growth_percentage": growth_percentage,
                "total_snapshots": len(history),
                "first_recorded_at": history[0]["recorded_at"],
                "last_recorded_at": history[-1]["recorded_at"]
            },

            "history": history,
            "growth_intervals": growth_intervals
        }

    except HTTPException:
        raise

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=str(error)
        )